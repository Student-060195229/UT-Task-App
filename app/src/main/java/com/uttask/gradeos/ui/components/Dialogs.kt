package com.uttask.gradeos.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.data.local.SemesterEntity
import com.uttask.gradeos.domain.CourseGradeSummary
import com.uttask.gradeos.domain.CourseInput
import com.uttask.gradeos.domain.UtRules
import com.uttask.gradeos.domain.UtScheme
import com.uttask.gradeos.ui.theme.UtColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CourseFormDialog(
    semesterId: String,
    editingCourse: CourseGradeSummary?,
    onDismiss: () -> Unit,
    onSubmit: (CourseInput, String?) -> Unit,
) {
    var kodeMk by remember(editingCourse) { mutableStateOf(editingCourse?.kodeMk ?: "") }
    var namaMk by remember(editingCourse) { mutableStateOf(editingCourse?.namaMk ?: "") }
    var sksText by remember(editingCourse) { mutableStateOf((editingCourse?.sks ?: 3).toString()) }
    var selectedScheme by remember(editingCourse) { mutableStateOf(editingCourse?.skema ?: UtScheme.TUTON) }
    var schemeExpanded by remember { mutableStateOf(false) }
    var tanggalMulai by remember(editingCourse) {
        mutableStateOf(editingCourse?.tanggalMulaiSesi1 ?: UtRules.todayWibYmd())
    }
    var namaTutor by remember(editingCourse) { mutableStateOf(editingCourse?.namaTutor ?: "") }
    var linkElearning by remember(editingCourse) { mutableStateOf(editingCourse?.linkElearning ?: "") }
    var linkDrive by remember(editingCourse) { mutableStateOf(editingCourse?.linkDrive ?: "") }
    var simulasiUasText by remember(editingCourse) {
        mutableStateOf((editingCourse?.simulasiUas ?: 75.0).toInt().toString())
    }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = UtColors.Surface,
        title = {
            Text(
                text = if (editingCourse == null) "Tambah Mata Kuliah" else "Edit ${editingCourse.kodeMk}",
                fontWeight = FontWeight.Bold,
                color = UtColors.TextPrimary,
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                errorMsg?.let { msg ->
                    Text(text = msg, color = UtColors.Rose, fontSize = 12.sp)
                }

                OutlinedTextField(
                    value = kodeMk,
                    onValueChange = { kodeMk = it.uppercase() },
                    label = { Text("Kode MK (contoh: MSIM4301)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("course_code_input"),
                )
                OutlinedTextField(
                    value = namaMk,
                    onValueChange = { namaMk = it },
                    label = { Text("Nama Mata Kuliah") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().testTag("course_name_input"),
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = sksText,
                        onValueChange = { sksText = it.filter(Char::isDigit).take(1) },
                        label = { Text("SKS (1–6)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = simulasiUasText,
                        onValueChange = { simulasiUasText = it.filter(Char::isDigit).take(3) },
                        label = { Text("Sim. UAS") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f),
                    )
                }

                ExposedDropdownMenuBox(
                    expanded = schemeExpanded,
                    onExpandedChange = { schemeExpanded = it },
                ) {
                    OutlinedTextField(
                        value = selectedScheme.label,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("Skema Tutorial UT") },
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = schemeExpanded) },
                        modifier = Modifier
                            .menuAnchor(MenuAnchorType.PrimaryNotEditable)
                            .fillMaxWidth(),
                    )
                    ExposedDropdownMenu(
                        expanded = schemeExpanded,
                        onDismissRequest = { schemeExpanded = false },
                        containerColor = UtColors.SurfaceElevated,
                    ) {
                        UtScheme.entries.forEach { scheme ->
                            DropdownMenuItem(
                                text = { Text(scheme.label, color = UtColors.TextPrimary) },
                                onClick = {
                                    selectedScheme = scheme
                                    schemeExpanded = false
                                },
                            )
                        }
                    }
                }
                Text(
                    text = selectedScheme.breakdown,
                    color = UtColors.Sky,
                    fontSize = 11.sp,
                )

                OutlinedTextField(
                    value = tanggalMulai,
                    onValueChange = { tanggalMulai = it.trim() },
                    label = { Text("Mulai Sesi 1 (YYYY-MM-DD)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = namaTutor,
                    onValueChange = { namaTutor = it },
                    label = { Text("Nama Tutor (Opsional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = linkElearning,
                    onValueChange = { linkElearning = it },
                    label = { Text("Link E-Learning UT (Opsional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = linkDrive,
                    onValueChange = { linkDrive = it },
                    label = { Text("Link Google Drive (Opsional)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            Button(
                modifier = Modifier.testTag("save_course_button"),
                colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                onClick = {
                    val input = CourseInput(
                        semesterId = semesterId,
                        kodeMk = kodeMk.trim().uppercase(),
                        namaMk = namaMk.trim(),
                        sks = sksText.toIntOrNull() ?: 0,
                        skema = selectedScheme,
                        tanggalMulaiSesi1 = tanggalMulai.trim(),
                        namaTutor = namaTutor.trim().ifEmpty { null },
                        linkElearning = linkElearning.trim().ifEmpty { null },
                        linkDrive = linkDrive.trim().ifEmpty { null },
                        simulasiUas = simulasiUasText.toDoubleOrNull() ?: -1.0,
                    )
                    val validationError = UtRules.validateCourseInput(input)
                    if (validationError != null) {
                        errorMsg = validationError
                    } else {
                        onSubmit(input, editingCourse?.courseId)
                    }
                },
            ) {
                Text(if (editingCourse == null) "Simpan" else "Perbarui", fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Batal", color = UtColors.TextSecondary)
            }
        },
    )
}

@Composable
fun SemesterManagerDialog(
    semesters: List<SemesterEntity>,
    activeSemesterId: String?,
    onDismiss: () -> Unit,
    onCreate: (String) -> Unit,
    onRename: (String, String) -> Unit,
    onSelect: (String) -> Unit,
    onDelete: (String) -> Unit,
) {
    var newName by remember { mutableStateOf("") }
    var editingId by remember { mutableStateOf<String?>(null) }
    var editingName by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = UtColors.Surface,
        title = { Text("Kelola Semester", fontWeight = FontWeight.Bold, color = UtColors.TextPrimary) },
        text = {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        label = { Text("Semester Baru") },
                        singleLine = true,
                        modifier = Modifier.weight(1f).testTag("semester_name_input"),
                    )
                    IconButton(
                        modifier = Modifier.testTag("add_semester_button"),
                        onClick = {
                            val trimmed = newName.trim()
                            if (trimmed.isEmpty()) {
                                errorMsg = "Nama semester wajib diisi."
                            } else {
                                errorMsg = null
                                onCreate(trimmed)
                                newName = ""
                            }
                        },
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = "Tambah semester", tint = UtColors.Sky)
                    }
                }
                errorMsg?.let { Text(it, color = UtColors.Rose, fontSize = 12.sp) }
                Spacer(Modifier.height(12.dp))

                LazyColumn(
                    modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    items(semesters, key = { it.id }) { sem ->
                        val isActive = sem.id == activeSemesterId
                        if (editingId == sem.id) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                OutlinedTextField(
                                    value = editingName,
                                    onValueChange = { editingName = it },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f),
                                )
                                IconButton(onClick = {
                                    if (editingName.isNotBlank()) {
                                        onRename(sem.id, editingName.trim())
                                        editingId = null
                                    }
                                }) {
                                    Icon(Icons.Rounded.Check, contentDescription = "Simpan", tint = UtColors.Emerald)
                                }
                            }
                        } else {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                TextButton(
                                    onClick = { onSelect(sem.id) },
                                    modifier = Modifier.weight(1f),
                                ) {
                                    Column(modifier = Modifier.fillMaxWidth()) {
                                        Text(
                                            text = sem.namaSemester,
                                            color = if (isActive) UtColors.Sky else UtColors.TextPrimary,
                                            fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                                            fontSize = 13.sp,
                                        )
                                        Text(
                                            text = if (isActive) "Aktif" else "Pilih semester",
                                            color = UtColors.TextMuted,
                                            fontSize = 11.sp,
                                        )
                                    }
                                }
                                IconButton(onClick = {
                                    editingId = sem.id
                                    editingName = sem.namaSemester
                                }) {
                                    Icon(Icons.Rounded.Edit, contentDescription = "Ubah nama", tint = UtColors.TextSecondary)
                                }
                                if (semesters.size > 1) {
                                    IconButton(onClick = { onDelete(sem.id) }) {
                                        Icon(Icons.Rounded.Delete, contentDescription = "Hapus semester", tint = UtColors.Rose)
                                    }
                                }
                            }
                            HorizontalDivider(color = UtColors.Border)
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Tutup", color = UtColors.Sky)
            }
        },
    )
}

@Composable
fun ConfirmDialog(
    title: String,
    description: String,
    confirmLabel: String,
    isDestructive: Boolean = true,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = UtColors.Surface,
        title = { Text(title, fontWeight = FontWeight.Bold, color = UtColors.TextPrimary) },
        text = { Text(description, color = UtColors.TextSecondary, fontSize = 13.sp) },
        confirmButton = {
            Button(
                modifier = Modifier.testTag("confirm_dialog_button"),
                onClick = onConfirm,
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (isDestructive) UtColors.Rose else UtColors.Sky,
                    contentColor = UtColors.Background,
                ),
            ) {
                Text(confirmLabel, fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Batal", color = UtColors.TextSecondary)
            }
        },
    )
}
