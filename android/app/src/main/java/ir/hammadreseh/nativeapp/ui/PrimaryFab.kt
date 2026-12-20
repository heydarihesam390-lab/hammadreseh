package ir.hammadreseh.nativeapp.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FloatingActionButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * The web's extended FAB (`.fab`): primary container, shape-lg (16), elevation 3 (6 dp),
 * title-s label. [expanded] false shows only the icon, as the web does when it collapses on scroll.
 */
@Composable
fun PrimaryFab(label: String, onClick: () -> Unit, modifier: Modifier = Modifier, expanded: Boolean = true) {
    ExtendedFloatingActionButton(
        onClick = onClick,
        modifier = modifier.staggeredEnter(3),
        expanded = expanded,
        shape = RoundedCornerShape(16.dp),
        containerColor = MaterialTheme.colorScheme.primaryContainer,
        contentColor = MaterialTheme.colorScheme.onPrimaryContainer,
        elevation = FloatingActionButtonDefaults.elevation(defaultElevation = 6.dp),
        icon = { Icon(Icons.Filled.Add, contentDescription = null) },
        text = { Text(label, style = MaterialTheme.typography.titleSmall) },
    )
}
