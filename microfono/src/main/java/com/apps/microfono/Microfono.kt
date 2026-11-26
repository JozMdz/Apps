package com.apps.microfono

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.AudioEffect
import android.media.audiofx.AutomaticGainControl
import android.media.audiofx.NoiseSuppressor
import android.os.Handler
import android.os.Looper
import android.os.Process
import android.os.SystemClock

/**
 * Lleva el sonido del micrófono a la bocina (la del teléfono o una Bluetooth conectada), en un hilo
 * de audio con prioridad alta y búferes chicos para que el retraso sea el menor posible.
 *
 * Lo enciende y apaga MicService. La pantalla (MainActivity) se entera del estado y del nivel con
 * [oyente]; los avisos llegan siempre en el hilo principal.
 */
object Microfono {

    interface Oyente {
        fun alCambiarEstado(encendido: Boolean, error: Int?)
        fun alMedirNivel(nivel: Float)
    }

    var oyente: Oyente? = null

    /** Lo usa MicService para cerrarse cuando el micrófono se apaga (por el botón o por un error). */
    var alApagarse: (() -> Unit)? = null

    @Volatile var volumen = 1f
        set(v) { field = v; procesador?.volumen = v }

    @Volatile var eco = 0f
        set(v) { field = v; procesador?.eco = v }

    val encendido: Boolean get() = hilo != null

    private val principal = Handler(Looper.getMainLooper())
    @Volatile private var corriendo = false
    private var hilo: Thread? = null
    private var procesador: Procesador? = null

    /** Enciende el micrófono. Devuelve false (y avisa con un error) si no se pudo. */
    @SuppressLint("MissingPermission")   // MainActivity pide el permiso antes de encender
    fun encender(): Boolean {
        if (hilo != null) return true
        val frecuencia = elegirFrecuencia() ?: return fallar(R.string.error_microfono)
        val minGrabar = AudioRecord.getMinBufferSize(frecuencia, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val grabadora = try {
            AudioRecord(MediaRecorder.AudioSource.MIC, frecuencia, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT, minGrabar * 2)
        } catch (e: Exception) {
            return fallar(R.string.error_microfono)
        }
        if (grabadora.state != AudioRecord.STATE_INITIALIZED) {
            grabadora.release()
            return fallar(R.string.error_microfono)
        }
        // Como en la versión web: quitar ruido, cancelar eco y nivelar la voz (si el teléfono lo tiene).
        val efectos = listOfNotNull(
            efecto(NoiseSuppressor.isAvailable()) { NoiseSuppressor.create(grabadora.audioSessionId) },
            efecto(AcousticEchoCanceler.isAvailable()) { AcousticEchoCanceler.create(grabadora.audioSessionId) },
            efecto(AutomaticGainControl.isAvailable()) { AutomaticGainControl.create(grabadora.audioSessionId) },
        )
        val minTocar = AudioTrack.getMinBufferSize(frecuencia, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val bocina = try {
            AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setSampleRate(frecuencia)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .build()
                )
                .setBufferSizeInBytes(minTocar)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
                .build()
        } catch (e: Exception) {
            efectos.forEach { it.release() }
            grabadora.release()
            return fallar(R.string.error_bocina)
        }

        val p = Procesador(frecuencia).also { it.volumen = volumen; it.eco = eco }
        procesador = p
        corriendo = true
        // Bloques de ~5 ms: poco retraso entre que hablas y que se oye.
        val bloque = ShortArray((frecuencia / 200).coerceAtLeast(64))
        hilo = Thread({
            Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO)
            var ultimoNivel = 0L
            var pico = 0f
            try {
                grabadora.startRecording()
                bocina.play()
                while (corriendo) {
                    val n = grabadora.read(bloque, 0, bloque.size)
                    if (n <= 0) continue
                    pico = maxOf(pico, p.procesar(bloque, n))
                    bocina.write(bloque, 0, n)
                    val ahora = SystemClock.uptimeMillis()
                    if (ahora - ultimoNivel >= 50) {   // la barra se actualiza unas 20 veces por segundo
                        val nivel = pico
                        principal.post { oyente?.alMedirNivel(nivel) }
                        pico = 0f
                        ultimoNivel = ahora
                    }
                }
            } catch (e: Exception) {
                principal.post { if (hilo != null) apagar(); oyente?.alCambiarEstado(false, R.string.error_microfono) }
            } finally {
                try { grabadora.stop() } catch (e: Exception) { }
                try { bocina.stop() } catch (e: Exception) { }
                efectos.forEach { it.release() }
                grabadora.release()
                bocina.release()
            }
        }, "microfono").also { it.start() }
        oyente?.alCambiarEstado(true, null)
        return true
    }

    fun apagar() {
        val h = hilo ?: return
        corriendo = false
        hilo = null
        try { h.join(500) } catch (e: InterruptedException) { }
        procesador?.limpiar()
        procesador = null
        oyente?.alCambiarEstado(false, null)
        oyente?.alMedirNivel(0f)
        alApagarse?.invoke()
    }

    private fun fallar(error: Int): Boolean {
        oyente?.alCambiarEstado(false, error)
        return false
    }

    private fun elegirFrecuencia(): Int? =
        intArrayOf(48000, 44100, 22050, 16000).firstOrNull {
            AudioRecord.getMinBufferSize(it, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT) > 0
        }

    private fun efecto(hay: Boolean, crear: () -> AudioEffect?): AudioEffect? {
        if (!hay) return null
        return try { crear()?.also { it.enabled = true } } catch (e: Exception) { null }
    }
}
