package com.bandite.sonicwalkscape.ui.tourdetail

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.bandite.sonicwalkscape.R
import com.bandite.sonicwalkscape.ui.theme.*
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

// Shown instead of "Start Tour" on a protected tour this install hasn't unlocked yet
@Composable
fun RedeemCodeBox(
    isRedeeming: Boolean,
    error: RedeemError?,
    onCodeChange: () -> Unit,
    onRedeem: (String) -> Unit
) {
    var code by rememberSaveable { mutableStateOf("") }
    val keyboard = LocalSoftwareKeyboardController.current
    val submit = {
        keyboard?.hide()
        onRedeem(code)
    }

    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Default.Lock, contentDescription = null, tint = BrandYellow, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = stringResource(R.string.paid_tour_title),
                fontSize = 16.sp,
                fontWeight = FontWeight.SemiBold,
                color = BrandCream
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = stringResource(R.string.paid_tour_message),
            fontSize = 13.sp,
            color = BrandCream,
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                value = code,
                // No uppercase() here: changing the text while the keyboard composes drops characters.
                // The keyboard starts in capitals and the backend ignores case anyway.
                onValueChange = {
                    code = it
                    onCodeChange()
                },
                placeholder = { Text(stringResource(R.string.redeem_code_hint), color = BrandCream.copy(alpha = 0.6f)) },
                singleLine = true,
                isError = error != null,
                keyboardOptions = KeyboardOptions(
                    capitalization = KeyboardCapitalization.Characters,
                    autoCorrect = false,
                    imeAction = ImeAction.Done
                ),
                keyboardActions = KeyboardActions(onDone = { submit() }),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = BrandCream,
                    unfocusedTextColor = BrandCream,
                    focusedBorderColor = BrandYellow,
                    unfocusedBorderColor = BrandCream.copy(alpha = 0.5f),
                    cursorColor = BrandYellow
                ),
                shape = RoundedCornerShape(28.dp),
                modifier = Modifier.weight(1f)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Button(
                onClick = { submit() },
                enabled = code.isNotBlank() && !isRedeeming,
                modifier = Modifier.height(56.dp),
                shape = RoundedCornerShape(50),
                colors = ButtonDefaults.buttonColors(containerColor = BrandYellow)
            ) {
                if (isRedeeming) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), color = BrandPurple, strokeWidth = 2.dp)
                } else {
                    Text(
                        text = stringResource(R.string.redeem_code_button),
                        fontWeight = FontWeight.SemiBold,
                        color = BrandPurple
                    )
                }
            }
        }
        error?.let {
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = stringResource(
                    when (it) {
                        RedeemError.INVALID -> R.string.redeem_error_invalid
                        RedeemError.EXPIRED -> R.string.redeem_error_expired
                        RedeemError.USED_UP -> R.string.redeem_error_used_up
                        RedeemError.OTHER_TOUR -> R.string.redeem_error_other_tour
                        RedeemError.ALREADY_UNLOCKED -> R.string.redeem_error_already
                        RedeemError.NETWORK -> R.string.redeem_error_network
                    }
                ),
                fontSize = 13.sp,
                color = Error,
                textAlign = TextAlign.Center
            )
        }
    }
}

// "2026-12-01T21:30:00.000Z" → short local date and time (e.g. "01/12/26, 22:30"); null if unparsable
fun formatAccessDate(iso: String): String? = try {
    DateTimeFormatter.ofLocalizedDateTime(FormatStyle.SHORT)
        .withZone(ZoneId.systemDefault())
        .format(Instant.parse(iso))
} catch (e: Exception) {
    null
}
