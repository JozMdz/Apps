package com.apps.microfono

import android.Manifest
import android.app.Application
import android.content.ComponentName
import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import android.widget.ImageButton
import android.widget.ProgressBar
import android.widget.SeekBar
import android.widget.TextView
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** La pantalla: deslizadores, permiso del micrófono, encender el servicio y mostrar el estado. */
@RunWith(RobolectricTestRunner::class)
@Config(qualifiers = "es-w411dp-h891dp-xhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class MainActivityTest {

    private val app: Application get() = RuntimeEnvironment.getApplication()

    /** Guarda cómo se ve la pantalla en build/capturas (para revisarla sin teléfono). */
    private fun captura(a: MainActivity, nombre: String) {
        val v = a.window.decorView
        shadowOf(android.os.Looper.getMainLooper()).idle()   // que termine de acomodar la pantalla
        val bitmap = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
        v.draw(Canvas(bitmap))
        val dir = File("build/capturas").apply { mkdirs() }
        File(dir, "$nombre.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    @After
    fun limpiar() {
        Microfono.oyente = null
        Microfono.volumen = 1f
        Microfono.eco = 0f
    }

    @Test
    fun losDeslizadoresMuestranYAplicanElPorcentajeYSeRecuerdan() {
        val c = Robolectric.buildActivity(MainActivity::class.java).setup()
        val a = c.get()
        assertEquals("100%", a.findViewById<TextView>(R.id.volumen_texto).text.toString())
        assertEquals("0%", a.findViewById<TextView>(R.id.eco_texto).text.toString())

        a.findViewById<SeekBar>(R.id.volumen).progress = 30   // pasos de 5 % → 150 %
        a.findViewById<SeekBar>(R.id.eco).progress = 25
        assertEquals("150%", a.findViewById<TextView>(R.id.volumen_texto).text.toString())
        assertEquals("25%", a.findViewById<TextView>(R.id.eco_texto).text.toString())
        assertEquals(1.5f, Microfono.volumen, 0.001f)
        assertEquals(0.25f, Microfono.eco, 0.001f)

        // Al volver a abrir la app, los deslizadores siguen donde se quedaron.
        c.pause().stop().destroy()
        val otra = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        assertEquals("150%", otra.findViewById<TextView>(R.id.volumen_texto).text.toString())
        assertEquals("25%", otra.findViewById<TextView>(R.id.eco_texto).text.toString())
    }

    @Test
    fun sinPermisoPideElMicrofonoYNoEnciende() {
        val a = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        a.findViewById<ImageButton>(R.id.boton).performClick()
        val pedidos = shadowOf(a).lastRequestedPermission
        assertTrue(pedidos.requestedPermissions.contains(Manifest.permission.RECORD_AUDIO))
        assertNull(shadowOf(app).nextStartedService)

        // Si dice que no: aviso en rojo.
        a.onRequestPermissionsResult(pedidos.requestCode, arrayOf(Manifest.permission.RECORD_AUDIO), intArrayOf(-1))
        val aviso = a.findViewById<TextView>(R.id.aviso)
        assertEquals(View.VISIBLE, aviso.visibility)
        assertTrue(aviso.text.toString().startsWith("No se pudo acceder al micrófono"))
    }

    @Test
    fun conPermisoElBotonEnciendeElServicio() {
        shadowOf(app).grantPermissions(Manifest.permission.RECORD_AUDIO, Manifest.permission.POST_NOTIFICATIONS)
        val a = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        a.findViewById<ImageButton>(R.id.boton).performClick()
        val servicio = shadowOf(app).nextStartedService
        assertEquals(ComponentName(app, MicService::class.java), servicio.component)
    }

    @Test
    fun muestraSiEstaEncendidoYElNivel() {
        val a = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        val boton = a.findViewById<ImageButton>(R.id.boton)
        assertFalse(boton.isActivated)
        captura(a, "1-apagado")

        Microfono.oyente!!.alCambiarEstado(true, null)
        assertTrue(boton.isActivated)
        assertEquals("Micrófono encendido", a.findViewById<TextView>(R.id.estado).text.toString())
        assertEquals("Habla: tu voz sale por la bocina", a.findViewById<TextView>(R.id.mensaje).text.toString())

        Microfono.oyente!!.alMedirNivel(0.5f)   // pico ×1.4 → 70 %
        assertEquals(70, a.findViewById<ProgressBar>(R.id.nivel).progress)
        a.findViewById<SeekBar>(R.id.volumen).progress = 36   // 180 %
        a.findViewById<SeekBar>(R.id.eco).progress = 20
        captura(a, "2-encendido")

        Microfono.oyente!!.alCambiarEstado(false, R.string.error_microfono)
        assertFalse(boton.isActivated)
        assertEquals(0, a.findViewById<ProgressBar>(R.id.nivel).progress)
        assertEquals(View.VISIBLE, a.findViewById<TextView>(R.id.aviso).visibility)
    }
}
