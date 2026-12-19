# Keep Room entities & generated implementations cleanly minimal
-keepattributes *Annotation*
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep @androidx.room.Entity class * { *; }
-dontwarn androidx.room.paging.**
