package io.github.falapps001.calendarwidget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLDecoder
import java.net.URLEncoder
import java.time.Instant

// Talks to the same Firebase project as the Calendar app, with plain REST calls.
// Only the sign-in token is kept (in this app's private storage); the password is never stored.
object Net {
    const val API_KEY = "AIzaSyAFo5kZliwvCUfIyB_G9wpC7Wi1MJRtLxw"
    const val PROJECT = "daybook-dbf33"
    const val APP_URL = "https://falapps001.github.io/calendar/"
    private const val MARGIN = 10 * 60 * 1000L // re-read 10 minutes of overlap, like the app
    private val DEF_LOC = Loc("Toyota", "Aichi, Japan", 35.0824, 137.1563)

    class Failure(msg: String) : Exception(msg)

    private fun http(url: String, body: String?, type: String = "application/json", auth: String? = null): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15000; c.readTimeout = 20000
        if (auth != null) c.setRequestProperty("Authorization", "Bearer $auth")
        if (body != null) {
            c.requestMethod = "POST"; c.doOutput = true; c.setRequestProperty("Content-Type", type)
            c.outputStream.use { it.write(body.toByteArray()) }
        }
        val code = c.responseCode
        val text = (if (code in 200..299) c.inputStream else (c.errorStream ?: c.inputStream)).bufferedReader().use { it.readText() }
        if (code !in 200..299) {
            val msg = try {
                val t = text.trim()
                val o = if (t.startsWith("[")) JSONArray(t).getJSONObject(0) else JSONObject(t)
                o.optJSONObject("error")?.optString("message") ?: "HTTP $code"
            } catch (e: Exception) { "HTTP $code" }
            throw Failure(friendly(msg))
        }
        return text
    }

    fun friendly(m: String): String = when (m.substringBefore(' ').substringBefore(':')) {
        "INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD", "EMAIL_NOT_FOUND" -> "Wrong email or password."
        "INVALID_EMAIL" -> "That email address looks wrong."
        "USER_DISABLED" -> "This account is disabled."
        "TOKEN_EXPIRED", "INVALID_REFRESH_TOKEN", "USER_NOT_FOUND" -> "Please sign in again in the Calendar Widget app."
        "TOO_MANY_ATTEMPTS_TRY_LATER" -> "Too many attempts. Try again later."
        else -> m
    }

    // ---------- account ----------
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("auth", Context.MODE_PRIVATE)
    fun email(ctx: Context): String? = prefs(ctx).getString("email", null)
    fun signedIn(ctx: Context) = prefs(ctx).getString("refresh", null) != null

    fun signIn(ctx: Context, email: String, password: String) {
        val r = JSONObject(http("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$API_KEY",
            JSONObject().put("email", email).put("password", password).put("returnSecureToken", true).toString()))
        prefs(ctx).edit().putString("uid", r.getString("localId")).putString("email", r.optString("email", email))
            .putString("refresh", r.getString("refreshToken")).putString("id", r.getString("idToken"))
            .putLong("exp", System.currentTimeMillis() + (r.optString("expiresIn", "3600").toLong() - 60) * 1000).apply()
        cacheFile(ctx).delete()
    }

    fun signOut(ctx: Context) { prefs(ctx).edit().clear().apply(); cacheFile(ctx).delete() }

    private fun idToken(ctx: Context): String {
        val p = prefs(ctx)
        val id = p.getString("id", null)
        if (id != null && p.getLong("exp", 0) > System.currentTimeMillis()) return id
        val refresh = p.getString("refresh", null) ?: throw Failure("Open the Calendar Widget app to sign in.")
        val r = JSONObject(http("https://securetoken.googleapis.com/v1/token?key=$API_KEY",
            "grant_type=refresh_token&refresh_token=" + URLEncoder.encode(refresh, "UTF-8"), "application/x-www-form-urlencoded"))
        p.edit().putString("id", r.getString("id_token")).putString("refresh", r.optString("refresh_token", refresh))
            .putLong("exp", System.currentTimeMillis() + (r.optString("expires_in", "3600").toLong() - 60) * 1000).apply()
        return r.getString("id_token")
    }

    // ---------- data (incremental, like the app's sync) ----------
    fun cacheFile(ctx: Context) = File(ctx.filesDir, "calendar.json")
    private fun wxFile(ctx: Context) = File(ctx.filesDir, "weather.json")

    /** Cached records: Firestore id -> JSON text. */
    fun cached(ctx: Context): Map<String, String> {
        val o = try { JSONObject(cacheFile(ctx).readText()) } catch (e: Exception) { return emptyMap() }
        if (o.optString("uid") != prefs(ctx).getString("uid", "")) return emptyMap()
        val d = o.optJSONObject("docs") ?: return emptyMap()
        return d.keys().asSequence().associateWith { d.getString(it) }
    }

    fun pull(ctx: Context) {
        val uid = prefs(ctx).getString("uid", null) ?: throw Failure("Open the Calendar Widget app to sign in.")
        val tok = idToken(ctx)
        val old = try { JSONObject(cacheFile(ctx).readText()) } catch (e: Exception) { JSONObject() }
        val same = old.optString("uid") == uid
        val last = if (same) old.optLong("last", 0) else 0
        val docs = if (same) old.optJSONObject("docs") ?: JSONObject() else JSONObject()
        val started = System.currentTimeMillis()
        val sq = JSONObject().put("from", JSONArray().put(JSONObject().put("collectionId", "calendar")))
        if (last > 0) sq.put("where", JSONObject().put("fieldFilter", JSONObject()
            .put("field", JSONObject().put("fieldPath", "u")).put("op", "GREATER_THAN_OR_EQUAL")
            .put("value", JSONObject().put("timestampValue", Instant.ofEpochMilli(last - MARGIN).toString()))))
        val res = JSONArray(http("https://firestore.googleapis.com/v1/projects/$PROJECT/databases/(default)/documents/users/$uid:runQuery",
            JSONObject().put("structuredQuery", sq).toString(), auth = tok))
        for (i in 0 until res.length()) {
            val d = res.getJSONObject(i).optJSONObject("document") ?: continue
            val id = URLDecoder.decode(d.getString("name").substringAfterLast('/'), "UTF-8")
            val f = d.optJSONObject("fields") ?: JSONObject()
            if (f.optJSONObject("del")?.optBoolean("booleanValue") == true) docs.remove(id)
            else f.optJSONObject("j")?.optString("stringValue")?.takeIf { it.isNotEmpty() }?.let { docs.put(id, it) }
        }
        val tmp = File(ctx.filesDir, "calendar.json.tmp")
        tmp.writeText(JSONObject().put("uid", uid).put("last", started).put("docs", docs).toString())
        tmp.renameTo(cacheFile(ctx))
    }

    fun locOf(D: Data) = D.loc ?: DEF_LOC

    /** Forecast for the next days; downloaded at most once an hour, the last one is kept for offline use. */
    fun weather(ctx: Context, D: Data, download: Boolean): Map<String, Wx> {
        if (!D.weather) return emptyMap()
        val loc = locOf(D)
        val c = try { JSONObject(wxFile(ctx).readText()) } catch (e: Exception) { null }
        val same = c != null && c.optDouble("lat") == loc.lat && c.optDouble("lon") == loc.lon
        if (same && (!download || System.currentTimeMillis() - c!!.optLong("at") < 3600000)) return weatherFromJson(c!!.optJSONObject("days"))
        if (!download) return emptyMap()
        return try {
            val j = JSONObject(http("https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}" +
                "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3", null))
            val days = parseWeather(j)
            wxFile(ctx).writeText(JSONObject().put("lat", loc.lat).put("lon", loc.lon).put("at", System.currentTimeMillis())
                .put("days", weatherToJson(days)).toString())
            days
        } catch (e: Exception) { if (same) weatherFromJson(c!!.optJSONObject("days")) else emptyMap() }
    }

    // last error shown on the widget (cleared after a good refresh)
    fun setError(ctx: Context, m: String?) = ctx.getSharedPreferences("state", Context.MODE_PRIVATE).edit().putString("err", m).apply()
    fun error(ctx: Context): String? = ctx.getSharedPreferences("state", Context.MODE_PRIVATE).getString("err", null)
}
