package com.apps.microfono

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.widget.ImageButton
import android.widget.ProgressBar
import android.widget.SeekBar
import android.widget.TextView

/**
 * Pantalla del micrófono: botón grande para encender/apagar, barra de nivel, volumen (0 a 300 %)
 * y eco (0 a 60 %). Igual que la versión web, pero como app: sigue funcionando con la pantalla
 * apagada y sale por la bocina Bluetooth si hay una conectada.
 */
class MainActivity : Activity(), Microfono.Oyente {

    companion object {
        private const val PEDIR_PERMISOS = 1
        private const val PREFS = "microfono"
    }

    private lateinit var boton: ImageButton
    private lateinit var estado: TextView
    private lateinit var mensaje: TextView
    private lateinit var nivel: ProgressBar
    private lateinit var volumen: SeekBar
    private lateinit var volumenTexto: TextView
    private lateinit var eco: SeekBar
    private lateinit var ecoTexto: TextView
    private lateinit var aviso: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        boton = findViewById(R.id.boton)
        estado = findViewById(R.id.estado)
        mensaje = findViewById(R.id.mensaje)
        nivel = findViewById(R.id.nivel)
        volumen = findViewById(R.id.volumen)
        volumenTexto = findViewById(R.id.volumen_texto)
        eco = findViewById(R.id.eco)
        ecoTexto = findViewById(R.id.eco_texto)
        aviso = findViewById(R.id.aviso)

        // Los deslizadores recuerdan dónde se quedaron.
        val prefs = getSharedPreferences(PREFS, MODE_PRIVATE)
        volumen.progress = prefs.getInt("volumen", 100) / 5      // pasos de 5 %: 0 a 60 → 0 % a 300 %
        eco.progress = prefs.getInt("eco", 0)                    // 0 a 60 %
        aplicarVolumen()
        aplicarEco()
        volumen.setOnSeekBarChangeListener(alMover { aplicarVolumen(); prefs.edit().putInt("volumen", volumen.progress * 5).apply() })
        eco.setOnSeekBarChangeListener(alMover { aplicarEco(); prefs.edit().putInt("eco", eco.progress).apply() })

        boton.setOnClickListener { if (Microfono.encendido) MicService.apagar(this) else encender() }
    }

    override fun onStart() {
        super.onStart()
        Microfono.oyente = this
        pintar(Microfono.encendido)
    }

    override fun onStop() {
        if (Microfono.oyente === this) Microfono.oyente = null
        super.onStop()
    }

    private fun aplicarVolumen() {
        val pct = volumen.progress * 5
        volumenTexto.text = getString(R.string.porcentaje, pct)
        Microfono.volumen = pct / 100f
    }

    private fun aplicarEco() {
        ecoTexto.text = getString(R.string.porcentaje, eco.progress)
        Microfono.eco = eco.progress / 100f
    }

    private fun encender() {
        aviso.visibility = View.GONE
        val faltan = mutableListOf<String>()
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            faltan += Manifest.permission.RECORD_AUDIO
        }
        // Android 13+: el aviso con el botón «Apagar» (si no lo deja, el micrófono funciona igual).
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            faltan += Manifest.permission.POST_NOTIFICATIONS
        }
        if (Manifest.permission.RECORD_AUDIO in faltan) {
            requestPermissions(faltan.toTypedArray(), PEDIR_PERMISOS)
            return
        }
        if (faltan.isNotEmpty()) requestPermissions(faltan.toTypedArray(), 0)
        MicService.encender(this)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != PEDIR_PERMISOS) return
        val i = permissions.indexOf(Manifest.permission.RECORD_AUDIO)
        if (i >= 0 && grantResults.getOrNull(i) == PackageManager.PERMISSION_GRANTED) {
            MicService.encender(this)
        } else {
            mostrarAviso(R.string.sin_permiso)
        }
    }

    override fun alCambiarEstado(encendido: Boolean, error: Int?) {
        pintar(encendido)
        if (error != null) mostrarAviso(error)
    }

    override fun alMedirNivel(nivel: Float) {
        // Como en la versión web: el pico ×1.4, hasta 100 %.
        this.nivel.progress = minOf(100, Math.round(nivel * 140))
    }

    private fun pintar(encendido: Boolean) {
        boton.isActivated = encendido
        boton.setImageResource(if (encendido) R.drawable.ic_mic_off else R.drawable.ic_mic)
        boton.contentDescription = getString(if (encendido) R.string.apagar_microfono else R.string.activar_microfono)
        estado.setText(if (encendido) R.string.encendido else R.string.apagado)
        mensaje.setText(if (encendido) R.string.habla else R.string.toca)
        if (!encendido) nivel.progress = 0
    }

    private fun mostrarAviso(texto: Int) {
        aviso.setText(texto)
        aviso.visibility = View.VISIBLE
    }

    private fun alMover(accion: () -> Unit) = object : SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(seekBar: SeekBar, progress: Int, fromUser: Boolean) = accion()
        override fun onStartTrackingTouch(seekBar: SeekBar) {}
        override fun onStopTrackingTouch(seekBar: SeekBar) {}
    }
}
