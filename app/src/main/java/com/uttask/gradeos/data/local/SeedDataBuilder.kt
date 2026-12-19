package com.uttask.gradeos.data.local

import com.uttask.gradeos.domain.UtRules
import java.time.Instant

/**
 * Provides a clean, empty starter semester without sample courses, activities, or logs.
 */
object EmptyStarterBuilder {
    fun buildDefaultSemester(nowEpochMs: Long = System.currentTimeMillis()): SemesterEntity {
        val year = Instant.ofEpochMilli(nowEpochMs).atZone(UtRules.WIB_ZONE).year
        return SemesterEntity(
            id = "sem-default-$year",
            namaSemester = "$year/${year + 1} Ganjil",
            isActive = true,
            createdAtEpochMs = nowEpochMs,
            updatedAtEpochMs = nowEpochMs,
        )
    }
}
