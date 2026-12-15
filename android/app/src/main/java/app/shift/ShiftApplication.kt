package app.shift

import android.app.Application

class ShiftApplication : Application() {
    lateinit var store: ShiftStore
        private set

    override fun onCreate() {
        super.onCreate()
        store = ShiftStore(this)
        store.start()
    }
}
