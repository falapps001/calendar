package io.github.falapps001.calendarwidget

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.inputmethod.EditorInfo
import android.widget.*

/** Sign in once; after that the widget refreshes on its own. */
class MainActivity : Activity() {
    private lateinit var box: LinearLayout
    private val dp get() = resources.displayMetrics.density

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding((24 * dp).toInt(), (40 * dp).toInt(), (24 * dp).toInt(), (24 * dp).toInt()) }
        box.setBackgroundColor(getColor(R.color.bg))
        setContentView(ScrollView(this).apply { addView(box); setBackgroundColor(getColor(R.color.bg)); fitsSystemWindows = true })
        draw()
    }

    private fun text(t: String, size: Float, color: Int = R.color.fg, bold: Boolean = false, top: Int = 0) = TextView(this).apply {
        text = t; textSize = size; setTextColor(getColor(color)); if (bold) setTypeface(typeface, Typeface.BOLD)
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = (top * dp).toInt() }
    }.also { box.addView(it) }

    private fun button(t: String, primary: Boolean, top: Int = 10, on: () -> Unit) = Button(this).apply {
        text = t; isAllCaps = false; textSize = 15f
        if (primary) { setBackgroundColor(getColor(R.color.accent)); setTextColor(if (isNight()) 0xFF000000.toInt() else 0xFFFFFFFF.toInt()) }
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = (top * dp).toInt() }
        setOnClickListener { on() }
    }.also { box.addView(it) }

    private fun isNight() = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES

    private fun field(hint: String, type: Int) = EditText(this).apply {
        this.hint = hint; inputType = type; textSize = 16f; setTextColor(getColor(R.color.fg)); setHintTextColor(getColor(R.color.muted)); isSingleLine = true
        layoutParams = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = (8 * dp).toInt() }
    }.also { box.addView(it) }

    private fun draw() {
        box.removeAllViews()
        text("Calendar Widget", 24f, bold = true)
        if (!Net.signedIn(this)) {
            text("Sign in with the same email and password as the Calendar app. Your password is not stored on this phone.", 14f, R.color.muted, top = 6)
            val email = field("Email", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS)
            val pass = field("Password", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD)
            val msg = text("", 13f, R.color.danger, top = 6).apply { visibility = View.GONE }
            lateinit var go: Button
            val submit = {
                val e = email.text.toString().trim(); val p = pass.text.toString()
                if (e.isEmpty() || p.isEmpty()) { msg.text = "Enter your email and password."; msg.visibility = View.VISIBLE }
                else {
                    go.isEnabled = false; go.text = "Signing in…"; msg.visibility = View.GONE
                    Thread {
                        val err = try { Net.signIn(this, e, p); Net.pull(this); Net.setError(this, null); null } catch (x: Exception) { x.message ?: "Could not sign in." }
                        runOnUiThread {
                            if (err == null) { Refresh.schedule(this); Refresh.now(this); Render.all(this); draw() }
                            else { go.isEnabled = true; go.text = "Sign in"; msg.text = if (err.startsWith("Unable to resolve") || err.contains("timeout")) "No internet connection." else err; msg.visibility = View.VISIBLE }
                        }
                    }.start()
                }
            }
            pass.imeOptions = EditorInfo.IME_ACTION_DONE
            pass.setOnEditorActionListener { _, a, _ -> if (a == EditorInfo.IME_ACTION_DONE) { submit(); true } else false }
            go = button("Sign in", true, 16) { submit() }
            return
        }
        text("Signed in as ${Net.email(this)}", 14f, R.color.muted, top = 6)
        val n = Render.ids(this).size
        text(if (n > 0) "Widget on your home screen: $n. It refreshes about every 15 minutes."
             else "Next: add the widget. Long-press an empty spot on your home screen, tap Widgets, find Calendar Widget, and drag it onto the screen. You can resize it: when it is 4 columns wide or more, events and tasks are shown side by side.",
            15f, top = 18)
        if (n == 0 && Build.VERSION.SDK_INT >= 26) {
            val mgr = getSystemService(AppWidgetManager::class.java)
            if (mgr.isRequestPinAppWidgetSupported) button("Add widget to home screen", true, 14) {
                mgr.requestPinAppWidget(ComponentName(this, CalendarWidget::class.java), null, null)
            }
        }
        button("Refresh widget now", n > 0, 14) { Refresh.now(this); Toast.makeText(this, "Refreshing…", Toast.LENGTH_SHORT).show() }
        button("Open Calendar", false) { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Net.APP_URL))) }
        button("Sign out", false, 28) { Net.signOut(this); Render.all(this); draw() }
        text("Tip: if the widget stops refreshing, allow this app to run in the background (Settings → Apps → Calendar Widget → Battery → Unrestricted).", 12f, R.color.muted, top = 20).gravity = Gravity.START
    }

    override fun onResume() { super.onResume(); if (::box.isInitialized) draw() }
}
