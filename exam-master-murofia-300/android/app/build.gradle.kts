plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Рақами версия: дар GitHub Actions аз рақами сохтан, дар компютер — 1
val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
// Калиди имзо (ихтиёрӣ): агар EM_KEYSTORE_FILE дода шавад, APK бо он имзо мешавад
val keystoreFile: String? = System.getenv("EM_KEYSTORE_FILE")

android {
    namespace = "tj.exammaster.murofia300"
    compileSdk = 34

    defaultConfig {
        applicationId = "tj.exammaster.murofia300"
        minSdk = 24
        targetSdk = 34
        versionCode = runNumber
        versionName = "1.0.$runNumber"
    }

    signingConfigs {
        if (keystoreFile != null) {
            create("release") {
                storeFile = file(keystoreFile)
                storePassword = System.getenv("EM_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("EM_KEY_ALIAS") ?: "huquq"
                keyPassword = System.getenv("EM_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Бе калиди худ APK бо калиди debug имзо мешавад (барои насби мустақим кор мекунад)
            signingConfig = if (keystoreFile != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

// Барнома аз папкаи ../web (ҳамон версияи веб) ба assets/www нусхабардорӣ мешавад
val syncWeb by tasks.registering(Sync::class) {
    from(rootProject.file("../web"))
    into(layout.projectDirectory.dir("src/main/assets/www"))
}
tasks.named("preBuild") { dependsOn(syncWeb) }

dependencies {
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.core:core-ktx:1.13.1")
}
