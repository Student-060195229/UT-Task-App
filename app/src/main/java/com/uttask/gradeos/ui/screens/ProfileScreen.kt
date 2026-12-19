package com.uttask.gradeos.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.uttask.gradeos.domain.CalendarExport
import com.uttask.gradeos.domain.DashboardKpi
import com.uttask.gradeos.domain.UserProfile
import com.uttask.gradeos.domain.UtRules
import com.uttask.gradeos.ui.components.UtCard
import com.uttask.gradeos.ui.theme.UtColors
import com.uttask.gradeos.ui.theme.UtMonoFontFamily
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    profile: UserProfile,
    semesterName: String,
    kpi: DashboardKpi,
    onSaveProfile: (UserProfile) -> Unit,
    onRequestResetDemo: () -> Unit,
) {
    val context = LocalContext.current
    var fullName by remember(profile) { mutableStateOf(profile.fullName) }
    var nim by remember(profile) { mutableStateOf(profile.nim) }
    var prodi by remember(profile) { mutableStateOf(profile.prodi) }
    var upbjj by remember(profile) { mutableStateOf(profile.upbjj) }
    var upbjjExpanded by remember { mutableStateOf(false) }
    var targetIpsText by remember(profile) { mutableStateOf(String.format(Locale.US, "%.2f", profile.targetIps)) }
    var portalUrl by remember(profile) { mutableStateOf(profile.portalElearningUrl) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // Identity Hero
        item(key = "profile_hero") {
            UtCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(
                            modifier = Modifier
                                .size(52.dp)
                                .background(UtColors.SkyContainer, RoundedCornerShape(14.dp)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = UtRules.getInitials(profile.fullName),
                                color = UtColors.Sky,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Column {
                            Text("Setelan Profil Lokal", color = UtColors.Sky, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                            Text(
                                profile.fullName.ifBlank { "Lengkapi Nama Mahasiswa" },
                                color = UtColors.TextPrimary,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = if (profile.nim.isNotBlank()) "NIM ${profile.nim} · ${profile.upbjj}" else profile.upbjj,
                                color = UtColors.TextSecondary,
                                fontSize = 12.sp,
                            )
                        }
                    }

                    HorizontalDivider(color = UtColors.Border)

                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column {
                            Text("Semester", color = UtColors.TextMuted, fontSize = 10.sp)
                            Text(semesterName.ifBlank { "—" }, color = UtColors.TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("Proyeksi / Target IPS", color = UtColors.TextMuted, fontSize = 10.sp)
                            Text(
                                text = String.format(Locale.US, "%.2f / %.2f", kpi.estimatedIps, profile.targetIps),
                                color = if (kpi.estimatedIps >= profile.targetIps) UtColors.Emerald else UtColors.Amber,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = UtMonoFontFamily,
                            )
                        }
                    }
                }
            }
        }

        // Edit Form
        item(key = "profile_form") {
            UtCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Identitas & Target Akademik", color = UtColors.TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    errorMsg?.let { Text(it, color = UtColors.Rose, fontSize = 12.sp) }

                    OutlinedTextField(
                        value = fullName,
                        onValueChange = { fullName = it },
                        label = { Text("Nama Lengkap") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("profile_name_input"),
                    )
                    OutlinedTextField(
                        value = nim,
                        onValueChange = { nim = it.filter(Char::isDigit).take(12) },
                        label = { Text("NIM UT (8–12 digit)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth().testTag("profile_nim_input"),
                    )
                    OutlinedTextField(
                        value = prodi,
                        onValueChange = { prodi = it },
                        label = { Text("Program Studi") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )

                    ExposedDropdownMenuBox(
                        expanded = upbjjExpanded,
                        onExpandedChange = { upbjjExpanded = it },
                    ) {
                        OutlinedTextField(
                            value = upbjj,
                            onValueChange = { upbjj = it },
                            label = { Text("UT Daerah / UPBJJ") },
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = upbjjExpanded) },
                            singleLine = true,
                            modifier = Modifier
                                .menuAnchor(MenuAnchorType.PrimaryEditable)
                                .fillMaxWidth(),
                        )
                        ExposedDropdownMenu(
                            expanded = upbjjExpanded,
                            onDismissRequest = { upbjjExpanded = false },
                            containerColor = UtColors.SurfaceElevated,
                        ) {
                            UtRules.UT_UPBJJ_LIST.forEach { item ->
                                DropdownMenuItem(
                                    text = { Text(item, color = UtColors.TextPrimary) },
                                    onClick = {
                                        upbjj = item
                                        upbjjExpanded = false
                                    },
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = targetIpsText,
                        onValueChange = { targetIpsText = it },
                        label = { Text("Target IPS (1.00 – 4.00)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        UtRules.TARGET_IPS_PRESETS.forEach { preset ->
                            val label = String.format(Locale.US, "%.2f", preset)
                            val isSelected = targetIpsText.toDoubleOrNull() == preset
                            FilterChip(
                                selected = isSelected,
                                onClick = { targetIpsText = label },
                                label = { Text(label, fontSize = 11.sp, fontFamily = UtMonoFontFamily) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = UtColors.SkyContainer,
                                    selectedLabelColor = UtColors.Sky,
                                ),
                            )
                        }
                    }

                    OutlinedTextField(
                        value = portalUrl,
                        onValueChange = { portalUrl = it },
                        label = { Text("URL Portal E-Learning UT") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )

                    if (portalUrl.isNotBlank() && UtRules.isValidOptionalUrl(portalUrl)) {
                        OutlinedButton(
                            onClick = { runCatching { CalendarExport.openExternalUrl(context, portalUrl.trim()) } },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Buka Portal E-Learning UT", color = UtColors.Sky, fontSize = 12.sp)
                        }
                    }

                    Spacer(Modifier.height(4.dp))
                    Button(
                        modifier = Modifier.fillMaxWidth().testTag("save_profile_button"),
                        colors = ButtonDefaults.buttonColors(containerColor = UtColors.Sky, contentColor = UtColors.Background),
                        onClick = {
                            val next = UserProfile(
                                fullName = fullName.trim(),
                                nim = nim.trim(),
                                prodi = prodi.trim(),
                                upbjj = upbjj.trim(),
                                targetIps = targetIpsText.toDoubleOrNull() ?: -1.0,
                                portalElearningUrl = portalUrl.trim(),
                            )
                            val err = UtRules.validateProfile(next)
                            if (err != null) {
                                errorMsg = err
                            } else {
                                errorMsg = null
                                onSaveProfile(next)
                            }
                        },
                    ) {
                        Text("Simpan Profil Lokal", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        // Direct On-Device Storage Info & Reset
        item(key = "storage_info") {
            UtCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Penyimpanan Langsung Android", color = UtColors.Emerald, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                    Text(
                        "100% offline tanpa backend cloud. Data akademik tersimpan di Room SQLite (mode WAL terindeks) dan profil di Preferences DataStore langsung pada perangkat Anda.",
                        color = UtColors.TextSecondary,
                        fontSize = 12.sp,
                    )
                    Spacer(Modifier.height(4.dp))
                    OutlinedButton(
                        onClick = onRequestResetDemo,
                        modifier = Modifier.fillMaxWidth().testTag("reset_local_data_button"),
                    ) {
                        Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Kosongkan Data Lokal", color = UtColors.TextPrimary, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}
