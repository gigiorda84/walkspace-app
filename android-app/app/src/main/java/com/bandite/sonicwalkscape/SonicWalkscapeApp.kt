package com.bandite.sonicwalkscape

import android.app.Application
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import com.bandite.sonicwalkscape.data.api.ApiClient
import com.bandite.sonicwalkscape.services.AnalyticsService
import com.bandite.sonicwalkscape.utils.CrashHandler
import dagger.hilt.android.HiltAndroidApp
import javax.inject.Inject

@HiltAndroidApp
class SonicWalkscapeApp : Application() {

    @Inject lateinit var analyticsService: AnalyticsService

    override fun onCreate() {
        // Before super.onCreate(): Hilt injection there may already make API calls
        ApiClient.init(this)
        super.onCreate()
        CrashHandler(this).install()

        ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onStop(owner: LifecycleOwner) {
                analyticsService.shutdown()
            }
        })
    }
}
