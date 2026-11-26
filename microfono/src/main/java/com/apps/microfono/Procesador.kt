package com.apps.microfono

import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.min

/**
 * Procesa el sonido del micrófono igual que la versión web (Web Audio):
 *
 *   micrófono → volumen → compresor → bocina
 *                  └─→ eco (retardo de 0.22 s con 35 % de realimentación) → mezcla del eco ─┘
 *
 * No depende de Android, así que se prueba en la computadora (ProcesadorTest).
 */
class Procesador(val frecuencia: Int) {

    /** Volumen: 0 a 3 (0 % a 300 %). */
    @Volatile var volumen = 1f

    /** Cuánto eco se mezcla: 0 a 0.6 (0 % a 60 %). */
    @Volatile var eco = 0f

    private val retardo = FloatArray((frecuencia * RETARDO_SEG).toInt().coerceAtLeast(1))
    private var pos = 0

    // Compresor sencillo (como DynamicsCompressorNode): baja la ganancia cuando la señal pasa del
    // umbral, para que con mucho volumen o eco no se sature ni truene la bocina.
    private var envolvente = 0f
    private val ataque = coeficiente(0.003f)
    private val relajacion = coeficiente(0.25f)

    private fun coeficiente(seg: Float) = exp(-1f / (frecuencia * seg))

    /**
     * Procesa [n] muestras de [buf] en el mismo arreglo. Devuelve el pico (0 a 1) después del
     * volumen y antes del compresor, que es lo que muestra la barra de nivel.
     */
    fun procesar(buf: ShortArray, n: Int): Float {
        var pico = 0f
        val vol = volumen
        val mezcla = eco
        for (i in 0 until n) {
            val x = buf[i] / 32768f * vol
            val a = abs(x)
            if (a > pico) pico = a

            // Eco: lo que sale de la línea de retardo vuelve a entrar un poco más bajito.
            val d = retardo[pos]
            retardo[pos] = x + d * REALIMENTACION
            pos = if (pos + 1 == retardo.size) 0 else pos + 1
            var y = x + d * mezcla

            // Compresor: sigue la envolvente y reduce lo que pase del umbral.
            val ay = abs(y)
            val k = if (ay > envolvente) ataque else relajacion
            envolvente = k * envolvente + (1 - k) * ay
            if (envolvente > UMBRAL) {
                val objetivo = UMBRAL + (envolvente - UMBRAL) / RAZON
                y *= objetivo / envolvente
            }
            // Límite final: nunca pasar del máximo (evita el «trueno» digital).
            if (y > 0.98f) y = 0.98f else if (y < -0.98f) y = -0.98f
            buf[i] = (y * 32767f).toInt().toShort()
        }
        return min(1f, pico)
    }

    /** Vacía el eco (al apagar y volver a encender no se oye lo de antes). */
    fun limpiar() {
        retardo.fill(0f)
        envolvente = 0f
    }

    companion object {
        const val RETARDO_SEG = 0.22f
        const val REALIMENTACION = 0.35f
        const val UMBRAL = 0.5f
        const val RAZON = 6f
    }
}
