package com.uttask.gradeos.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.domain.ActivityCategory
import com.uttask.gradeos.domain.DeadlineUrgency
import com.uttask.gradeos.domain.SyncStatus
import com.uttask.gradeos.domain.TaskStatus
import com.uttask.gradeos.domain.UrgencyTone
import com.uttask.gradeos.ui.theme.UtColors

fun gradeColor(grade: String): Color = when {
    grade.startsWith("A") -> UtColors.Emerald
    grade.startsWith("B") -> UtColors.Sky
    grade.startsWith("C") -> UtColors.Amber
    else -> UtColors.Rose
}

fun categoryColor(categoryLabel: String): Color = when (ActivityCategory.fromLabel(categoryLabel)) {
    ActivityCategory.TUGAS_WAJIB -> UtColors.Rose
    ActivityCategory.PRAKTIKUM -> UtColors.Violet
    ActivityCategory.TMK -> UtColors.Amber
    ActivityCategory.UAS -> UtColors.Emerald
    ActivityCategory.DISKUSI -> UtColors.Sky
    else -> UtColors.TextSecondary
}

fun statusColor(statusLabel: String): Color = when (TaskStatus.fromLabel(statusLabel)) {
    TaskStatus.SELESAI -> UtColors.Emerald
    TaskStatus.DRAFT -> UtColors.Amber
    TaskStatus.BELUM -> UtColors.Rose
}

fun syncStatusColor(code: String): Color = when (SyncStatus.fromCode(code)) {
    SyncStatus.SYNCED -> UtColors.Emerald
    SyncStatus.NEEDS_UPDATE -> UtColors.Amber
    SyncStatus.FAILED -> UtColors.Rose
    SyncStatus.NOT_SYNCED -> UtColors.TextMuted
}

@Composable
fun UtCard(
    modifier: Modifier = Modifier,
    borderColor: Color = UtColors.Border,
    content: @Composable () -> Unit,
) {
    Surface(
        modifier = modifier,
        color = UtColors.Surface,
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, borderColor),
        content = content,
    )
}

@Composable
fun UrgencyChip(urgency: DeadlineUrgency) {
    val (bg, fg) = when (urgency.tone) {
        UrgencyTone.OVERDUE -> UtColors.RoseContainer to UtColors.Rose
        UrgencyTone.TODAY -> UtColors.AmberContainer to UtColors.Amber
        UrgencyTone.SOON -> UtColors.SkyContainer to UtColors.Sky
        UrgencyTone.DONE -> UtColors.EmeraldContainer to UtColors.Emerald
        UrgencyTone.NORMAL -> Color(0x14FFFFFF) to UtColors.TextSecondary
    }
    Box(
        modifier = Modifier
            .background(bg, RoundedCornerShape(6.dp))
            .padding(horizontal = 7.dp, vertical = 2.dp),
    ) {
        Text(
            text = urgency.label,
            color = fg,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
        )
    }
}
