package com.apps.microfono

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Mantiene el micrófono encendido aunque se apague la pantalla o se cambie de app, con un aviso
 * fijo que tiene el botón «Apagar».
 */
class MicService : Service() {

    companion object {
        private const val CANAL = "microfono"
        private const val AVISO = 1
        private const val APAGAR = "com.apps.microfono.APAGAR"

        fun encender(context: Context) {
            context.startForegroundService(Intent(context, MicService::class.java))
        }

        fun apagar(context: Context) {
            context.startService(Intent(context, MicService::class.java).setAction(APAGAR))
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == APAGAR) {
            Microfono.apagar()
            cerrar()
            return START_NOT_STICKY
        }
        // Obligatorio poco después de startForegroundService, aunque luego se apague.
        mostrarAviso()
        Microfono.alApagarse = { cerrar() }
        if (!Microfono.encender()) cerrar()
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        Microfono.alApagarse = null
        Microfono.apagar()
        super.onDestroy()
    }

    private fun cerrar() {
        Microfono.alApagarse = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun mostrarAviso() {
        val avisos = getSystemService(NotificationManager::class.java)
        avisos.createNotificationChannel(
            NotificationChannel(CANAL, getString(R.string.canal), NotificationManager.IMPORTANCE_LOW)
        )
        val abrir = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val apagar = PendingIntent.getService(
            this, 1, Intent(this, MicService::class.java).setAction(APAGAR),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val aviso = Notification.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_mic)
            .setContentTitle(getString(R.string.aviso_titulo))
            .setContentText(getString(R.string.aviso_texto))
            .setContentIntent(abrir)
            .setOngoing(true)
            .addAction(Notification.Action.Builder(null, getString(R.string.apagar), apagar).build())
            .build()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(AVISO, aviso, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } else {
                startForeground(AVISO, aviso)
            }
        } catch (e: Exception) {
            // El sistema no dejó ponerlo en primer plano: el micrófono funciona mientras la app esté abierta.
        }
    }
}
