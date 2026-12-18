package org.fieldsky.app

import java.io.File
import java.net.HttpURLConnection
import java.net.Proxy
import java.net.URL
import org.json.JSONObject

// Only a debug build can use the loopback exception and receive the app-private token.
internal fun localChatStep(directory: File, body: String): JSONObject {
    val file = File(directory, "sky-token")
    if (!file.exists()) return JSONObject().put("status", 401)
    val connection = URL("http://127.0.0.1:8787/v1/sky").openConnection(Proxy.NO_PROXY) as HttpURLConnection
    try {
        connection.instanceFollowRedirects = false
        connection.connectTimeout = 4000
        connection.readTimeout = 105000
        connection.requestMethod = "POST"
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.setRequestProperty("Authorization", "Bearer " + file.readText().trim())
        connection.outputStream.use { it.write(body.toByteArray()) }
        val result = JSONObject().put("status", connection.responseCode)
        if (connection.responseCode == 200) {
            val data = connection.inputStream.bufferedReader().use { it.readText() }
            result.put("step", JSONObject(data))
        }
        return result
    } finally {
        connection.disconnect()
    }
}
