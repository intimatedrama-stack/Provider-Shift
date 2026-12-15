package app.shift

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import app.shift.sms.SmsBridge
import app.shift.ui.ShiftRoot

class MainActivity : ComponentActivity() {
    private val store: ShiftStore
        get() = (application as ShiftApplication).store

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions(),
    ) {
        store.refreshSms(this)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!SmsBridge.hasPermission(this)) {
            permissionLauncher.launch(
                arrayOf(
                    Manifest.permission.RECEIVE_SMS,
                    Manifest.permission.READ_SMS,
                    Manifest.permission.SEND_SMS,
                    Manifest.permission.READ_PHONE_STATE,
                ),
            )
        } else {
            store.refreshSms(this)
        }
        setContent {
            val snap by store.state.collectAsState()
            ShiftRoot(
                snap = snap,
                store = store,
                onRequestSms = {
                    permissionLauncher.launch(
                        arrayOf(
                            Manifest.permission.RECEIVE_SMS,
                            Manifest.permission.READ_SMS,
                            Manifest.permission.SEND_SMS,
                            Manifest.permission.READ_PHONE_STATE,
                        ),
                    )
                },
            )
        }
    }

    override fun onResume() {
        super.onResume()
        store.refreshSms(this)
    }
}
