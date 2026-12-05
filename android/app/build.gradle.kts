plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "io.github.falapps001.calendarwidget"
    compileSdk = 35
    defaultConfig {
        applicationId = "io.github.falapps001.calendarwidget"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1"
    }
    // One fixed key so every new APK installs over the previous one.
    signingConfigs {
        create("widget") {
            storeFile = file("widget.keystore")
            storePassword = "calendarwidget"
            keyAlias = "widget"
            keyPassword = "calendarwidget"
        }
    }
    buildTypes {
        release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("widget") }
        debug { signingConfig = signingConfigs.getByName("widget") }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
    testOptions { unitTests.isReturnDefaultValues = true }
}

dependencies {
    implementation("androidx.work:work-runtime:2.9.1")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
