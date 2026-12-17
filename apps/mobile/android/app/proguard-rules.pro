# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# JSR-305 compile-time annotations referenced by Tink / crypto dependencies
-dontwarn javax.annotation.Nullable
-dontwarn javax.annotation.concurrent.GuardedBy

# Capacitor Core & Plugin annotations (reflective bridge invocation)
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}

# SQLCipher + @capacitor-community/sqlite JNI classes
-keep class com.getcapacitor.community.database.sqlite.** { *; }
-keep class net.zetetic.** { *; }
-keepclassmembers class * {
    native <methods>;
}

# Secure Storage + Biometric + Android Keystore helpers
-keep class com.aparajita.capacitor.securestorage.** { *; }
-keep class ee.forgr.biometric.** { *; }
-keep class androidx.security.crypto.** { *; }
-keep class com.google.crypto.tink.integration.android.** { *; }
-dontwarn com.google.api.client.http.**
-dontwarn org.joda.time.**

# Local Notifications & Background Runner JS engine JNI
-keep class com.capacitorjs.plugins.localnotifications.** { *; }
-keep class io.ionic.backgroundrunner.** { *; }
-keep class io.ionic.libs.ionandroidjsengine.** { *; }
