package com.immunospectra.plugins

import android.Manifest
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * IMMUNO-SPECTRA Native Android Capacitor Plugin:
 * Unprocessed 48 kHz 16-bit PCM Aero-Acoustic Nasal Rhinomanometry (Unilateral PNIF
 * & Rohrer Internal Nasal Valve Turbulence) + Lundberg Trans-Nasal Hum Paranasal
 * Sinus Helmholtz Ostiomeatal Resonance Scanner with Barometric Air-Density Compensation.
 */
@CapacitorPlugin(
    name = "ImmunoRhinoAcoustic",
    permissions = [
        Permission(strings = [Manifest.permission.RECORD_AUDIO], alias = "microphone")
    ]
)
class ImmunoRhinoAcousticPlugin : Plugin(), SensorEventListener {

    companion object {
        private const val SAMPLE_RATE_HZ = 48000
        private const val FFT_SIZE = 4096
        private const val STANDARD_AIR_DENSITY = 1.196 // kg/m^3 at 1013.25 hPa, 22 C
    }

    private var audioRecord: AudioRecord? = null
    private val isCapturing = AtomicBoolean(false)
    private var captureThread: Thread? = null

    private var sensorManager: SensorManager? = null
    private var pressureSensor: Sensor? = null
    private var tempSensor: Sensor? = null

    @Volatile
    private var currentPressureHpa: Double = 1013.25

    @Volatile
    private var currentTempCelsius: Double = 22.0

    override fun load() {
        super.load()
        val ctx = context ?: return
        sensorManager = ctx.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        pressureSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_PRESSURE)
        tempSensor = sensorManager?.getDefaultSensor(Sensor.TYPE_AMBIENT_TEMPERATURE)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        event ?: return
        when (event.sensor.type) {
            Sensor.TYPE_PRESSURE -> {
                val hpa = event.values.firstOrNull()?.toDouble() ?: return
                if (hpa in 650.0..1080.0) currentPressureHpa = hpa
            }
            Sensor.TYPE_AMBIENT_TEMPERATURE -> {
                val c = event.values.firstOrNull()?.toDouble() ?: return
                if (c in -10.0..55.0) currentTempCelsius = c
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // Not required for steady-state barometric air-density compensation
    }

    @PluginMethod
    fun getSensorCapabilities(call: PluginCall) {
        val result = JSObject().apply {
            put("sampleRateHz", SAMPLE_RATE_HZ)
            put("fftSize", FFT_SIZE)
            put("supportsUnprocessedAudio", Build.VERSION.SDK_INT >= Build.VERSION_CODES.N)
            put("hasBarometer", pressureSensor != null)
            put("hasAmbientThermometer", tempSensor != null)
            put("barometricPressureHpa", currentPressureHpa)
            put("ambientTempCelsius", currentTempCelsius)
            put("airDensityKgM3", computeAirDensityKgM3(currentPressureHpa, currentTempCelsius))
            put("micPermission", getPermissionState("microphone").toString())
        }
        call.resolve(result)
    }

    @PluginMethod
    fun startAcousticCapture(call: PluginCall) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "micPermissionCallback")
            return
        }
        val mode = call.getString("mode", "pnif_sniff") ?: "pnif_sniff"
        val nostril = call.getString("nostril", "left") ?: "left"
        val sinusVolumeCm3 = call.getDouble("sinusVolumeCm3") ?: 15.0
        val ostiumLengthMm = call.getDouble("ostiumLengthMm") ?: 12.0

        beginCaptureLoop(mode, nostril, sinusVolumeCm3, ostiumLengthMm, call)
    }

    @PermissionCallback
    private fun micPermissionCallback(call: PluginCall) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            startAcousticCapture(call)
        } else {
            call.reject("Microphone permission is required for 48 kHz unprocessed rhinomanometry.")
        }
    }

    @PluginMethod
    fun stopAcousticCapture(call: PluginCall) {
        stopInternal()
        call.resolve(JSObject().put("stopped", true))
    }

    private fun stopInternal() {
        isCapturing.set(false)
        sensorManager?.unregisterListener(this)
        try {
            captureThread?.join(350)
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        }
        captureThread = null
        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: IllegalStateException) {
            // Already stopped
        }
        audioRecord = null
    }

    private fun beginCaptureLoop(
        mode: String,
        nostril: String,
        sinusVolumeCm3: Double,
        ostiumLengthMm: Double,
        call: PluginCall
    ) {
        stopInternal()

        pressureSensor?.let { sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL) }
        tempSensor?.let { sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL) }

        val minBuf = AudioRecord.getMinBufferSize(
            SAMPLE_RATE_HZ,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        val bufferBytes = max(minBuf, FFT_SIZE * 2 * 2)
        val source = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            MediaRecorder.AudioSource.UNPROCESSED
        } else {
            MediaRecorder.AudioSource.VOICE_RECOGNITION
        }

        val recorder = try {
            AudioRecord(
                source,
                SAMPLE_RATE_HZ,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                bufferBytes
            )
        } catch (sec: SecurityException) {
            call.reject("SecurityException initializing AudioRecord: ${sec.message}")
            return
        }

        if (recorder.state != AudioRecord.STATE_INITIALIZED) {
            recorder.release()
            call.reject("Failed to initialize 48 kHz UNPROCESSED AudioRecord stream.")
            return
        }

        audioRecord = recorder
        isCapturing.set(true)
        recorder.startRecording()

        captureThread = thread(name = "ImmunoRhinoDSP", isDaemon = true) {
            val pcmBuffer = ShortArray(FFT_SIZE)
            val real = DoubleArray(FFT_SIZE)
            val imag = DoubleArray(FFT_SIZE)
            val hannWindow = DoubleArray(FFT_SIZE) { i ->
                0.5 * (1.0 - cos(2.0 * PI * i / (FFT_SIZE - 1)))
            }

            while (isCapturing.get()) {
                val readCount = recorder.read(pcmBuffer, 0, FFT_SIZE)
                if (readCount < FFT_SIZE) continue

                var sumSq = 0.0
                for (i in 0 until FFT_SIZE) {
                    val sample = pcmBuffer[i].toDouble() / 32768.0
                    sumSq += sample * sample
                    real[i] = sample * hannWindow[i]
                    imag[i] = 0.0
                }
                val rms = sqrt(sumSq / FFT_SIZE)
                val splDb = 20.0 * log10(max(1e-6, rms)) + 94.0

                fftInPlace(real, imag)

                val binHz = SAMPLE_RATE_HZ.toDouble() / FFT_SIZE.toDouble()
                val frame = analyzeFrame(
                    real = real,
                    imag = imag,
                    binHz = binHz,
                    rms = rms,
                    splDb = splDb,
                    mode = mode,
                    nostril = nostril,
                    sinusVolumeCm3 = sinusVolumeCm3,
                    ostiumLengthMm = ostiumLengthMm
                )
                notifyListeners("rhinoAcousticFrame", frame)
            }
        }

        call.resolve(
            JSObject()
                .put("started", true)
                .put("mode", mode)
                .put("nostril", nostril)
                .put("sampleRateHz", SAMPLE_RATE_HZ)
                .put("audioSource", if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) "UNPROCESSED" else "VOICE_RECOGNITION")
        )
    }

    private fun analyzeFrame(
        real: DoubleArray,
        imag: DoubleArray,
        binHz: Double,
        rms: Double,
        splDb: Double,
        mode: String,
        nostril: String,
        sinusVolumeCm3: Double,
        ostiumLengthMm: Double
    ): JSObject {
        val rho = computeAirDensityKgM3(currentPressureHpa, currentTempCelsius)
        val rhoCorrection = sqrt(STANDARD_AIR_DENSITY / max(0.7, rho))

        var laminarEnergy = 1e-12
        var turbulentEnergy = 1e-12
        var humBandEnergy = 1e-12
        var highBandEnergy = 1e-12
        var peakHumFreqHz = 150.0
        var peakHumMag = 0.0

        val spectrumPreview = JSArray()
        val maxBin = min(FFT_SIZE / 2, (4800.0 / binHz).toInt())

        for (b in 1..maxBin) {
            val freq = b * binHz
            val power = (real[b] * real[b] + imag[b] * imag[b]) / (FFT_SIZE.toDouble() * FFT_SIZE.toDouble())
            if (freq in 150.0..600.0) laminarEnergy += power
            if (freq in 800.0..4500.0) turbulentEnergy += power
            if (freq in 110.0..350.0) {
                humBandEnergy += power
                if (power > peakHumMag) {
                    peakHumMag = power
                    peakHumFreqHz = freq
                }
            }
            if (freq in 500.0..1500.0) highBandEnergy += power
            if (b % 4 == 0 && freq <= 4500.0) {
                spectrumPreview.put(10.0 * log10(max(1e-12, power)))
            }
        }

        val turbLaminarRatio = turbulentEnergy / max(1e-12, laminarEnergy)
        // Aero-acoustic PNIF estimation from RMS turbulent pressure fluctuations calibrated at 3 cm lateral distance
        val rawFlowLpm = (18.0 + 115.0 * (rms * 14.0) * (1.0 / (1.0 + 0.32 * max(0.0, turbLaminarRatio - 0.45)))) * rhoCorrection
        val estimatedPnifLpm = rawFlowLpm.coerceIn(8.0, 190.0)

        // Lundberg Sinus Ostial Patency Index (SOPI dB) & inferred ostium cross-sectional area
        val sopiDb = 10.0 * log10(humBandEnergy / max(1e-12, highBandEnergy))
        val cSound = 331.3 * sqrt(1.0 + 34.0 / 273.15)
        val vM3 = sinusVolumeCm3 * 1e-6
        val lEffM = (ostiumLengthMm * 1e-3) + 0.0021
        val inferredOstiumAreaMm2 = (((2.0 * PI * peakHumFreqHz / cSound).let { it * it }) * vM3 * lEffM * 1e6)
            .coerceIn(0.2, 8.5)

        return JSObject().apply {
            put("mode", mode)
            put("nostril", nostril)
            put("splDb", splDb)
            put("estimatedPnifLpm", estimatedPnifLpm)
            put("turbulentToLaminarRatio", turbLaminarRatio)
            put("peakHelmholtzHz", peakHumFreqHz)
            put("sopiDb", sopiDb)
            put("inferredOstiumAreaMm2", inferredOstiumAreaMm2)
            put("barometricHpa", currentPressureHpa)
            put("ambientTempC", currentTempCelsius)
            put("airDensityKgM3", rho)
            put("spectrumDb", spectrumPreview)
        }
    }

    private fun computeAirDensityKgM3(pressureHpa: Double, tempCelsius: Double): Double {
        val pPa = pressureHpa.coerceIn(650.0, 1080.0) * 100.0
        val tKelvin = (tempCelsius.coerceIn(-10.0, 55.0)) + 273.15
        return pPa / (287.058 * tKelvin)
    }

    /**
     * In-place iterative Cooley-Tukey Radix-2 FFT (power-of-two N = 4096).
     */
    private fun fftInPlace(real: DoubleArray, imag: DoubleArray) {
        val n = real.size
        var j = 0
        for (i in 1 until n) {
            var bit = n shr 1
            while (j and bit != 0) {
                j = j xor bit
                bit = bit shr 1
            }
            j = j xor bit
            if (i < j) {
                val tr = real[i]; real[i] = real[j]; real[j] = tr
                val ti = imag[i]; imag[i] = imag[j]; imag[j] = ti
            }
        }
        var len = 2
        while (len <= n) {
            val angle = -2.0 * PI / len
            val wLenR = cos(angle)
            val wLenI = sin(angle)
            var i = 0
            while (i < n) {
                var wr = 1.0
                var wi = 0.0
                for (k in 0 until len / 2) {
                    val uR = real[i + k]
                    val uI = imag[i + k]
                    val vR = real[i + k + len / 2] * wr - imag[i + k + len / 2] * wi
                    val vI = real[i + k + len / 2] * wi + imag[i + k + len / 2] * wr
                    real[i + k] = uR + vR
                    imag[i + k] = uI + vI
                    real[i + k + len / 2] = uR - vR
                    imag[i + k + len / 2] = uI - vI
                    val nextWr = wr * wLenR - wi * wLenI
                    wi = wr * wLenI + wi * wLenR
                    wr = nextWr
                }
                i += len
            }
            len = len shl 1
        }
    }

    override fun handleOnDestroy() {
        stopInternal()
        super.handleOnDestroy()
    }
}
