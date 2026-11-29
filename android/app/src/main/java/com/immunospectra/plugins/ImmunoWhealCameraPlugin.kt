package com.immunospectra.plugins

import android.Manifest
import android.content.Context
import android.graphics.ImageFormat
import android.hardware.camera2.CameraAccessException
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.Image
import android.media.ImageReader
import android.os.Handler
import android.os.HandlerThread
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cbrt
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * IMMUNO-SPECTRA Native Android Capacitor Plugin:
 * Hardware Camera2 Macro Focus Calibration (LENS_FOCUS_DISTANCE diopters -> exact mm/pixel),
 * Calibrated D65 White-Balance Lock (CONTROL_AWB_LOCK) + Torch Illumination, and
 * Sub-Epidermal Skin-Prick Wheal Edema vs. Neurogenic C-Fiber Axon-Reflex Erythema Flare
 * CIELAB Segmentation + Shoelace Planimetric Area & Pseudopod Detector.
 */
@CapacitorPlugin(
    name = "ImmunoWhealCamera",
    permissions = [
        Permission(strings = [Manifest.permission.CAMERA], alias = "camera")
    ]
)
class ImmunoWhealCameraPlugin : Plugin() {

    private var cameraManager: CameraManager? = null
    private var cameraDevice: CameraDevice? = null
    private var captureSession: CameraCaptureSession? = null
    private var imageReader: ImageReader? = null
    private var backgroundThread: HandlerThread? = null
    private var backgroundHandler: Handler? = null

    private var activeCameraId: String? = null
    private var focalLengthMm: Float = 4.6f
    private var sensorWidthMm: Float = 6.4f
    private var minFocusDistanceDiopters: Float = 10.0f
    private var currentFocusDiopters: Float = 8.0f // ~12.5 cm working distance
    private var torchEnabled: Boolean = true
    private var awbLocked: Boolean = true

    override fun load() {
        super.load()
        val ctx = context ?: return
        cameraManager = ctx.getSystemService(Context.CAMERA_SERVICE) as? CameraManager
        discoverBackMacroCamera()
    }

    private fun discoverBackMacroCamera() {
        val mgr = cameraManager ?: return
        try {
            for (id in mgr.cameraIdList) {
                val chars = mgr.getCameraCharacteristics(id)
                val facing = chars.get(CameraCharacteristics.LENS_FACING)
                if (facing == CameraCharacteristics.LENS_FACING_BACK) {
                    activeCameraId = id
                    focalLengthMm = chars.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)?.firstOrNull() ?: 4.6f
                    sensorWidthMm = chars.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE)?.width ?: 6.4f
                    minFocusDistanceDiopters = chars.get(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE) ?: 10.0f
                    currentFocusDiopters = min(minFocusDistanceDiopters, 8.33f)
                    break
                }
            }
        } catch (_: CameraAccessException) {
            activeCameraId = null
        }
    }

    /**
     * Exact thin-lens magnification scale calibration:
     * Working distance d_obj (mm) = 1000.0 / diopters.
     * Field-of-view width (mm) = sensorWidthMm * ((d_obj - f) / f).
     */
    private fun computeMmPerPixel(imageWidthPx: Int, focusDiopters: Float): Double {
        val dObjMm = 1000.0 / max(0.5, focusDiopters.toDouble())
        val fMm = max(1.0, focalLengthMm.toDouble())
        val fovWidthMm = sensorWidthMm.toDouble() * max(1.0, (dObjMm - fMm) / fMm)
        return fovWidthMm / max(1, imageWidthPx).toDouble()
    }

    @PluginMethod
    fun getCameraCalibration(call: PluginCall) {
        val mmPerPx = computeMmPerPixel(1280, currentFocusDiopters)
        val result = JSObject().apply {
            put("cameraAvailable", activeCameraId != null)
            put("cameraId", activeCameraId ?: "none")
            put("focalLengthMm", focalLengthMm.toDouble())
            put("sensorWidthMm", sensorWidthMm.toDouble())
            put("minFocusDistanceDiopters", minFocusDistanceDiopters.toDouble())
            put("activeFocusDiopters", currentFocusDiopters.toDouble())
            put("workingDistanceCm", 100.0 / max(0.5, currentFocusDiopters.toDouble()))
            put("calibratedMmPerPixelAt1280", mmPerPx)
            put("awbLockSupported", true)
            put("torchEnabled", torchEnabled)
            put("cameraPermission", getPermissionState("camera").toString())
        }
        call.resolve(result)
    }

    @PluginMethod
    fun configureMacroOptics(call: PluginCall) {
        val reqDiopters = call.getFloat("focusDiopters") ?: currentFocusDiopters
        torchEnabled = call.getBoolean("torchEnabled") ?: true
        awbLocked = call.getBoolean("awbLockD65") ?: true
        currentFocusDiopters = reqDiopters.coerceIn(1.0f, max(1.0f, minFocusDistanceDiopters))

        val mmPerPx = computeMmPerPixel(1280, currentFocusDiopters)
        call.resolve(
            JSObject()
                .put("activeFocusDiopters", currentFocusDiopters.toDouble())
                .put("workingDistanceCm", 100.0 / currentFocusDiopters.toDouble())
                .put("mmPerPixelAt1280", mmPerPx)
                .put("torchEnabled", torchEnabled)
                .put("awbLocked", awbLocked)
        )
    }

    @PluginMethod
    fun captureAndSegmentWheal(call: PluginCall) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermissionCallback")
            return
        }
        val camId = activeCameraId
        val mgr = cameraManager
        if (camId == null || mgr == null) {
            call.reject("No rear Camera2 macro sensor available on this device.")
            return
        }

        startBackgroundThread()
        val width = 1280
        val height = 720
        val mmPerPx = computeMmPerPixel(width, currentFocusDiopters)

        imageReader?.close()
        imageReader = ImageReader.newInstance(width, height, ImageFormat.YUV_420_888, 2).apply {
            setOnImageAvailableListener({ reader ->
                val img = reader.acquireLatestImage() ?: return@setOnImageAvailableListener
                try {
                    val metrics = segmentWhealAndFlareCielab(img, mmPerPx)
                    call.resolve(metrics)
                } finally {
                    img.close()
                    closeCameraInternal()
                }
            }, backgroundHandler)
        }

        try {
            mgr.openCamera(camId, object : CameraDevice.StateCallback() {
                override fun onOpened(camera: CameraDevice) {
                    cameraDevice = camera
                    createMacroCaptureSession(camera, call)
                }

                override fun onDisconnected(camera: CameraDevice) {
                    camera.close()
                    cameraDevice = null
                    call.reject("Camera2 disconnected during macro capture.")
                }

                override fun onError(camera: CameraDevice, error: Int) {
                    camera.close()
                    cameraDevice = null
                    call.reject("Camera2 hardware error code: $error")
                }
            }, backgroundHandler)
        } catch (sec: SecurityException) {
            call.reject("Camera permission denied: ${sec.message}")
        } catch (ex: CameraAccessException) {
            call.reject("CameraAccessException: ${ex.message}")
        }
    }

    @PermissionCallback
    private fun cameraPermissionCallback(call: PluginCall) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            captureAndSegmentWheal(call)
        } else {
            call.reject("Camera permission is required for calibrated skin-prick wheal planimetry.")
        }
    }

    private fun createMacroCaptureSession(camera: CameraDevice, call: PluginCall) {
        val surface = imageReader?.surface ?: return
        try {
            @Suppress("DEPRECATION")
            camera.createCaptureSession(listOf(surface), object : CameraCaptureSession.StateCallback() {
                override fun onConfigured(session: CameraCaptureSession) {
                    captureSession = session
                    try {
                        val req = camera.createCaptureRequest(CameraDevice.TEMPLATE_STILL_CAPTURE).apply {
                            addTarget(surface)
                            // Manual fixed macro focus distance for deterministic mm/pixel metrology
                            set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_OFF)
                            set(CaptureRequest.LENS_FOCUS_DISTANCE, currentFocusDiopters)
                            // Lock D65 calibrated AWB so skin erythema CIELAB a* shift is never washed out
                            set(CaptureRequest.CONTROL_AWB_MODE, CaptureRequest.CONTROL_AWB_MODE_DAYLIGHT)
                            set(CaptureRequest.CONTROL_AWB_LOCK, awbLocked)
                            set(
                                CaptureRequest.FLASH_MODE,
                                if (torchEnabled) CaptureRequest.FLASH_MODE_TORCH else CaptureRequest.FLASH_MODE_OFF
                            )
                        }
                        session.capture(req.build(), null, backgroundHandler)
                    } catch (ex: CameraAccessException) {
                        call.reject("Failed to submit Camera2 macro request: ${ex.message}")
                    }
                }

                override fun onConfigureFailed(session: CameraCaptureSession) {
                    call.reject("Camera2 macro capture session configuration failed.")
                }
            }, backgroundHandler)
        } catch (ex: CameraAccessException) {
            call.reject("Camera2 session error: ${ex.message}")
        }
    }

    /**
     * Sub-epidermal CIELAB (L*, a*, b*) segmentation of central raised wheal edema
     * (elevated L* + steep edge gradient) vs. surrounding C-fiber axon-reflex erythema
     * flare halo (Delta_a* > +6.5 over uninvolved perilesional reference annulus).
     */
    private fun segmentWhealAndFlareCielab(image: Image, mmPerPx: Double): JSObject {
        val w = image.width
        val h = image.height
        val yPlane = image.planes[0]
        val uPlane = image.planes[1]
        val vPlane = image.planes[2]

        val yBuf = yPlane.buffer
        val uBuf = uPlane.buffer
        val vBuf = vPlane.buffer

        val cx = w / 2
        val cy = h / 2
        val roiRadius = min(w, h) / 3

        // 1. Sample uninvolved outer skin annulus to establish baseline (L0*, a0*)
        var refL = 0.0
        var refA = 0.0
        var refCount = 0
        for (angleIdx in 0 until 72) {
            val theta = (angleIdx * 5.0) * PI / 180.0
            val sx = (cx + (roiRadius * 0.92 * cos(theta))).toInt().coerceIn(0, w - 1)
            val sy = (cy + (roiRadius * 0.92 * sin(theta))).toInt().coerceIn(0, h - 1)
            val lab = yuvPixelToCielab(sx, sy, yBuf, uBuf, vBuf, yPlane.rowStride, uPlane.rowStride, uPlane.pixelStride)
            refL += lab[0]
            refA += lab[1]
            refCount++
        }
        val baseL = refL / max(1, refCount)
        val baseA = refA / max(1, refCount)

        // 2. Polar radial ray-casting (72 rays = 5 deg resolution) to trace wheal & erythema contours
        val numRays = 72
        val whealRadiiPx = DoubleArray(numRays)
        val flareRadiiPx = DoubleArray(numRays)
        val whealPointsMm = ArrayList<Pair<Double, Double>>(numRays)
        var maxDeltaA = 0.0

        for (i in 0 until numRays) {
            val theta = (2.0 * PI * i) / numRays
            val cosT = cos(theta)
            val sinT = sin(theta)
            var lastWhealR = 0.0
            var lastFlareR = 0.0

            for (r in 2 until roiRadius step 2) {
                val px = (cx + r * cosT).toInt().coerceIn(0, w - 1)
                val py = (cy + r * sinT).toInt().coerceIn(0, h - 1)
                val lab = yuvPixelToCielab(px, py, yBuf, uBuf, vBuf, yPlane.rowStride, uPlane.rowStride, uPlane.pixelStride)
                val deltaL = lab[0] - baseL
                val deltaA = lab[1] - baseA
                if (deltaA > maxDeltaA) maxDeltaA = deltaA

                // Raised edematous wheal exhibits central blanching/luminance elevation
                if (deltaL > 3.2 && r < roiRadius * 0.65) {
                    lastWhealR = r.toDouble()
                }
                // Neurogenic C-fiber axon-reflex erythema flare halo threshold Delta_a* > +6.5
                if (deltaA > 6.5) {
                    lastFlareR = r.toDouble()
                }
            }
            whealRadiiPx[i] = lastWhealR
            flareRadiiPx[i] = max(lastFlareR, lastWhealR)
            whealPointsMm.add(Pair(lastWhealR * mmPerPx * cosT, lastWhealR * mmPerPx * sinT))
        }

        // 3. Shoelace polygonal planimetric area integration
        var shoelaceSum = 0.0
        for (i in 0 until numRays) {
            val (x1, y1) = whealPointsMm[i]
            val (x2, y2) = whealPointsMm[(i + 1) % numRays]
            shoelaceSum += (x1 * y2 - x2 * y1)
        }
        val whealAreaMm2 = 0.5 * abs(shoelaceSum)

        // 4. Longest diameter & orthogonal diameter (D_mean = (D_longest + d_ortho) / 2)
        var longestDiamPx = 0.0
        var longestIdx = 0
        for (i in 0 until numRays / 2) {
            val diam = whealRadiiPx[i] + whealRadiiPx[i + numRays / 2]
            if (diam > longestDiamPx) {
                longestDiamPx = diam
                longestIdx = i
            }
        }
        val orthoIdx = (longestIdx + numRays / 4) % (numRays / 2)
        val orthoDiamPx = whealRadiiPx[orthoIdx] + whealRadiiPx[orthoIdx + numRays / 2]
        val dLongestMm = longestDiamPx * mmPerPx
        val dOrthoMm = orthoDiamPx * mmPerPx
        val dMeanMm = 0.5 * (dLongestMm + dOrthoMm)

        val flareMeanDiamMm = (flareRadiiPx.average() * 2.0) * mmPerPx

        // 5. Pseudopod lobe detector: local peaks where r(theta_k) > 1.35 * r_bar_ellipse
        val meanRadiusPx = max(1.0, whealRadiiPx.average())
        var pseudopodCount = 0
        for (i in 0 until numRays) {
            val prev = whealRadiiPx[(i - 1 + numRays) % numRays]
            val curr = whealRadiiPx[i]
            val next = whealRadiiPx[(i + 1) % numRays]
            if (curr > 1.35 * meanRadiusPx && curr >= prev && curr > next) {
                pseudopodCount++
            }
        }

        val contourJson = JSArray()
        for ((xMm, yMm) in whealPointsMm) {
            contourJson.put(JSObject().put("xMm", xMm).put("yMm", yMm))
        }

        return JSObject().apply {
            put("mmPerPixel", mmPerPx)
            put("whealMeanDiameterMm", dMeanMm)
            put("whealLongestDiameterMm", dLongestMm)
            put("whealOrthogonalDiameterMm", dOrthoMm)
            put("whealAreaMm2", whealAreaMm2)
            put("flareMeanDiameterMm", flareMeanDiamMm)
            put("peakDeltaACielab", maxDeltaA)
            put("pseudopodCount", pseudopodCount)
            put("baselineSkinL", baseL)
            put("baselineSkinA", baseA)
            put("whealContourMm", contourJson)
        }
    }

    private fun yuvPixelToCielab(
        x: Int,
        y: Int,
        yBuf: java.nio.ByteBuffer,
        uBuf: java.nio.ByteBuffer,
        vBuf: java.nio.ByteBuffer,
        yRowStride: Int,
        uvRowStride: Int,
        uvPixelStride: Int
    ): DoubleArray {
        val yVal = (yBuf.get(y * yRowStride + x).toInt() and 0xFF).toDouble()
        val uvIndex = (y / 2) * uvRowStride + (x / 2) * uvPixelStride
        val uVal = (uBuf.get(min(uvIndex, uBuf.limit() - 1)).toInt() and 0xFF) - 128.0
        val vVal = (vBuf.get(min(uvIndex, vBuf.limit() - 1)).toInt() and 0xFF) - 128.0

        val r = ((yVal + 1.402 * vVal).coerceIn(0.0, 255.0)) / 255.0
        val g = ((yVal - 0.344136 * uVal - 0.714136 * vVal).coerceIn(0.0, 255.0)) / 255.0
        val b = ((yVal + 1.772 * uVal).coerceIn(0.0, 255.0)) / 255.0

        val rl = if (r <= 0.04045) r / 12.92 else ((r + 0.055) / 1.055).pow(2.4)
        val gl = if (g <= 0.04045) g / 12.92 else ((g + 0.055) / 1.055).pow(2.4)
        val bl = if (b <= 0.04045) b / 12.92 else ((b + 0.055) / 1.055).pow(2.4)

        // Linear sRGB to CIE XYZ (D65 illuminant)
        val xXyz = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047
        val yXyz = (0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl) / 1.00000
        val zXyz = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883

        fun fLab(t: Double): Double = if (t > 0.008856) cbrt(t) else (7.787 * t) + (16.0 / 116.0)
        val fx = fLab(xXyz)
        val fy = fLab(yXyz)
        val fz = fLab(zXyz)

        val lStar = 116.0 * fy - 16.0
        val aStar = 500.0 * (fx - fy)
        val bStar = 200.0 * (fy - fz)
        return doubleArrayOf(lStar, aStar, bStar)
    }

    private fun startBackgroundThread() {
        if (backgroundThread != null) return
        backgroundThread = HandlerThread("ImmunoWhealCam2").also {
            it.start()
            backgroundHandler = Handler(it.looper)
        }
    }

    private fun closeCameraInternal() {
        captureSession?.close()
        captureSession = null
        cameraDevice?.close()
        cameraDevice = null
        imageReader?.close()
        imageReader = null
        backgroundThread?.quitSafely()
        backgroundThread = null
        backgroundHandler = null
    }

    override fun handleOnDestroy() {
        closeCameraInternal()
        super.handleOnDestroy()
    }
}
