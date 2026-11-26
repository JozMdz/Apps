package com.apps.microfono

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/** El procesamiento de audio (volumen, eco y compresor), sin Android. */
class ProcesadorTest {

    private val fr = 48000
    private val retardo = (fr * Procesador.RETARDO_SEG).toInt()

    private fun tono(n: Int, amp: Float) = ShortArray(n) { (amp * 32767 * Math.sin(it * 0.05)).toInt().toShort() }

    @Test
    fun sinEcoYVolumen100ElSonidoPasaIgual() {
        val p = Procesador(fr)
        val entrada = tono(2000, 0.2f)
        val buf = entrada.copyOf()
        p.procesar(buf, buf.size)
        for (i in buf.indices) assertEquals(entrada[i].toFloat(), buf[i].toFloat(), 2f)
    }

    @Test
    fun elVolumenMultiplica() {
        val p = Procesador(fr).apply { volumen = 2f }
        val buf = ShortArray(100) { 3000 }
        p.procesar(buf, buf.size)
        assertEquals(6000f, buf[50].toFloat(), 3f)
    }

    @Test
    fun elEcoSeOyeA022SegundosYSeVaApagando() {
        val p = Procesador(fr).apply { eco = 0.5f }
        val buf = ShortArray(retardo * 3)
        buf[0] = 8000   // un golpe
        p.procesar(buf, buf.size)
        assertEquals(0f, buf[retardo / 2].toFloat(), 1f)                     // silencio entre medio
        val primero = buf[retardo].toFloat()
        val segundo = buf[retardo * 2].toFloat()
        assertEquals(8000 * 0.5f, primero, 3f)                               // eco: golpe × mezcla
        assertEquals(8000 * 0.5f * Procesador.REALIMENTACION, segundo, 3f)   // segundo eco más bajito
    }

    @Test
    fun sinEcoNoHayRepeticion() {
        val p = Procesador(fr)
        val buf = ShortArray(retardo * 2)
        buf[0] = 8000
        p.procesar(buf, buf.size)
        assertEquals(0f, buf[retardo].toFloat(), 0f)
    }

    @Test
    fun conMuchoVolumenNuncaSeSaturaNiCambiaDeSigno() {
        val p = Procesador(fr).apply { volumen = 3f; eco = 0.6f }
        val entrada = tono(fr, 0.9f)
        val buf = entrada.copyOf()
        p.procesar(buf, buf.size)
        for (i in buf.indices) {
            assertTrue(abs(buf[i].toInt()) <= (0.98f * 32767).toInt() + 1)
            // la forma de la onda se respeta: mismo signo que la entrada (sin «dar la vuelta» por desborde)
            if (abs(entrada[i].toInt()) > 2000 && i < retardo) assertTrue(entrada[i] * buf[i] >= 0)
        }
    }

    @Test
    fun elNivelEsElPicoDespuesDelVolumen() {
        val p = Procesador(fr).apply { volumen = 2f }
        val buf = ShortArray(10) { if (it == 3) 8192 else 0 }   // 0.25
        assertEquals(0.5f, p.procesar(buf, buf.size), 0.001f)
        val fuerte = Procesador(fr).apply { volumen = 3f }
        assertEquals(1f, fuerte.procesar(ShortArray(10) { 30000 }, 10), 0f)   // la barra llega hasta 100 %
    }

    @Test
    fun limpiarBorraElEco() {
        val p = Procesador(fr).apply { eco = 0.5f }
        val buf = ShortArray(retardo / 2)
        buf[0] = 8000
        p.procesar(buf, buf.size)
        p.limpiar()
        val despues = ShortArray(retardo)
        p.procesar(despues, despues.size)
        assertTrue(despues.all { it.toInt() == 0 })
    }
}
