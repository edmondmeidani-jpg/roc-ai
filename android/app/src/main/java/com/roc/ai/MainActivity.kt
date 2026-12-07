package com.roc.ai

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.MediaStore
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout

/** Roc AI for Android: the Roc AI web app in a full-screen WebView, with video upload, full screen video and share links. */
class MainActivity : Activity() {
    companion object {
        const val HOME = "https://edmondmeidani-jpg.github.io/roc-ai/"
        private const val PICK = 7
        private const val PERM = 8
    }

    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var fullView: View? = null
    private var fullCallback: WebChromeClient.CustomViewCallback? = null
    private lateinit var chrome: WebChromeClient
    private var afterPerms: ((Boolean) -> Unit)? = null

    /** ask Android for the permissions a web feature needs (camera/mic for LIVE, location for Friends) */
    private fun withPerms(perms: Array<String>, then: (Boolean) -> Unit) {
        val missing = perms.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) return then(true)
        afterPerms = then
        requestPermissions(missing.toTypedArray(), PERM)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == PERM) {
            val ok = grantResults.isNotEmpty() && grantResults.all { it == PackageManager.PERMISSION_GRANTED }
            afterPerms?.invoke(ok)
            afterPerms = null
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        web = WebView(this).apply { setBackgroundColor(Color.BLACK) }
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setGeolocationEnabled(true)
            loadWithOverviewMode = true
            useWideViewPort = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = userAgentString + " RocApp/1.0"
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                // Roc AI and Supabase (login e-mails) stay inside; everything else opens in the browser / other apps
                // Google / Facebook / X refuse logins inside apps: open them in the browser, they come back on rocai://auth
                val social = (u.path ?: "").contains("/auth/v1/authorize")
                if (!social && (u.host == "edmondmeidani-jpg.github.io" || (u.host ?: "").endsWith("supabase.co"))) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, u)) }
                return true
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) {
                    view.loadDataWithBaseURL(null, offlinePage(), "text/html", "utf-8", null)
                }
            }
        }
        chrome = object : WebChromeClient() {
            // "Choose a video" in Créer → the phone's gallery / files
            override fun onShowFileChooser(view: WebView, cb: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = cb
                val accept = params.acceptTypes?.firstOrNull { it.isNotBlank() } ?: "*/*"
                if (params.isCaptureEnabled && accept.startsWith("video")) {
                    // "Camera" in Create: record a video with the phone camera
                    withPerms(arrayOf(android.Manifest.permission.CAMERA, android.Manifest.permission.RECORD_AUDIO)) { ok ->
                        if (!ok) { fileCallback?.onReceiveValue(null); fileCallback = null; return@withPerms }
                        try {
                            startActivityForResult(Intent(MediaStore.ACTION_VIDEO_CAPTURE).putExtra(MediaStore.EXTRA_DURATION_LIMIT, 180), PICK)
                        } catch (e: Exception) {
                            fileCallback?.onReceiveValue(null); fileCallback = null
                        }
                    }
                    return true
                }
                val pick = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = if (accept.startsWith("image")) "image/*" else if (accept.startsWith("video")) "video/*" else "*/*"
                }
                return try {
                    startActivityForResult(Intent.createChooser(pick, null), PICK)
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }

            // LIVE: camera + microphone for the web page
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val want = mutableListOf<String>()
                    if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) want += android.Manifest.permission.CAMERA
                    if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                        want += android.Manifest.permission.RECORD_AUDIO
                        want += android.Manifest.permission.MODIFY_AUDIO_SETTINGS
                    }
                    if (request.origin.host != "edmondmeidani-jpg.github.io") { request.deny(); return@runOnUiThread }
                    withPerms(want.toTypedArray()) { ok -> if (ok) request.grant(request.resources) else request.deny() }
                }
            }

            // Friends: location, only after the person switches sharing on
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                val ours = origin.contains("edmondmeidani-jpg.github.io")
                if (!ours) return callback.invoke(origin, false, false)
                withPerms(arrayOf(android.Manifest.permission.ACCESS_COARSE_LOCATION)) { ok -> callback.invoke(origin, ok, false) }
            }

            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                fullView = view
                fullCallback = callback
                root.addView(view, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                web.visibility = View.GONE
            }

            override fun onHideCustomView() {
                fullView?.let { root.removeView(it) }
                fullView = null
                fullCallback?.onCustomViewHidden()
                web.visibility = View.VISIBLE
            }
        }

        web.webChromeClient = chrome

        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl(target(intent) ?: HOME)
    }

    /** a link that should open inside Roc AI: a Roc AI page, or the end of a social login */
    private fun target(i: Intent?): String? {
        val d = i?.data ?: return null
        if (d.scheme == "rocai" && d.host == "auth") {
            val frag = d.encodedFragment ?: d.encodedQuery ?: return HOME
            return HOME + "?login=" + System.currentTimeMillis() + "#" + frag
        }
        return d.toString().takeIf { it.startsWith(HOME) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        target(intent)?.let { web.loadUrl(it) }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == PICK) {
            val uris = WebChromeClient.FileChooserParams.parseResult(resultCode, data)
            fileCallback?.onReceiveValue(uris)
            fileCallback = null
            return
        }
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        when {
            fullView != null -> chrome.onHideCustomView()
            web.canGoBack() -> web.goBack()
            else -> @Suppress("DEPRECATION") super.onBackPressed()
        }
    }

    override fun onPause() {
        super.onPause()
        web.evaluateJavascript("document.querySelectorAll('video').forEach(v=>v.pause())", null)
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    private fun offlinePage(): String = """
        <html><body style="background:#0b0b12;color:#f5f5fa;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center">
        <div><div style="font-size:42px;font-weight:900;background:linear-gradient(90deg,#22e1ff,#7a5cff,#ff4fb8);-webkit-background-clip:text;color:transparent">Roc AI</div>
        <p style="opacity:.7">Pas de connexion / Pa internet / No internet</p>
        <button onclick="location.href='$HOME'" style="margin-top:14px;padding:14px 28px;border:0;border-radius:14px;color:#fff;font-size:16px;font-weight:800;background:linear-gradient(90deg,#8b5cf6,#ec4899)">↻</button></div>
        </body></html>
    """.trimIndent()
}
