# SQLCipher is called from native code.
-keep class net.sqlcipher.** { *; }
-keep class net.zetetic.** { *; }

# Scheduled notifications are stored as JSON and read back with Gson.
-keep class com.dexterous.** { *; }
-keepattributes Signature
-keepattributes *Annotation*
-keep class * extends com.google.gson.reflect.TypeToken
