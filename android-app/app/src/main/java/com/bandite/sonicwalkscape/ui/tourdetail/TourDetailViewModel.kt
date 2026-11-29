package com.bandite.sonicwalkscape.ui.tourdetail

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.bandite.sonicwalkscape.data.api.ApiService
import com.bandite.sonicwalkscape.data.api.VoucherRequest
import com.bandite.sonicwalkscape.data.models.Tour
import com.bandite.sonicwalkscape.data.models.TourPoint
import com.bandite.sonicwalkscape.services.AnalyticsService
import com.bandite.sonicwalkscape.services.TourDownloadManager
import com.bandite.sonicwalkscape.services.UserPreferencesManager
import com.bandite.sonicwalkscape.utils.DebugLogger
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class TourDetailViewModel @Inject constructor(
    private val apiService: ApiService,
    private val userPreferencesManager: UserPreferencesManager,
    private val tourDownloadManager: TourDownloadManager,
    private val analyticsService: AnalyticsService
) : ViewModel() {

    private val _tour = MutableStateFlow<Tour?>(null)
    val tour: StateFlow<Tour?> = _tour.asStateFlow()

    private val _points = MutableStateFlow<List<TourPoint>>(emptyList())
    val points: StateFlow<List<TourPoint>> = _points.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _error = MutableStateFlow<String?>(null)
    val error: StateFlow<String?> = _error.asStateFlow()

    private val _isDownloaded = MutableStateFlow(false)
    val isDownloaded: StateFlow<Boolean> = _isDownloaded.asStateFlow()

    val downloadProgress: StateFlow<Float> = tourDownloadManager.downloadProgress
    val isDownloading: StateFlow<Boolean> = tourDownloadManager.isDownloading

    private val _downloadError = MutableStateFlow<String?>(null)
    val downloadError: StateFlow<String?> = _downloadError.asStateFlow()

    val preferredLanguage: Flow<String> = userPreferencesManager.preferredLanguage

    // Protected tours: access state from the backend (accessExpiresAt null = forever)
    private val _hasAccess = MutableStateFlow(true)
    val hasAccess: StateFlow<Boolean> = _hasAccess.asStateFlow()

    private val _accessExpiresAt = MutableStateFlow<String?>(null)
    val accessExpiresAt: StateFlow<String?> = _accessExpiresAt.asStateFlow()

    private val _isRedeeming = MutableStateFlow(false)
    val isRedeeming: StateFlow<Boolean> = _isRedeeming.asStateFlow()

    private val _redeemError = MutableStateFlow<RedeemError?>(null)
    val redeemError: StateFlow<RedeemError?> = _redeemError.asStateFlow()

    private var lastLanguages: List<String> = emptyList()

    fun loadTour(tourId: String, availableLanguages: List<String> = emptyList()) {
        lastLanguages = availableLanguages
        viewModelScope.launch {
            _isLoading.value = true
            _error.value = null

            try {
                val preferredLang = userPreferencesManager.preferredLanguage.first()
                // Use preferred language if available for this tour, otherwise use first available
                val language = if (availableLanguages.isEmpty() || availableLanguages.contains(preferredLang)) {
                    preferredLang
                } else {
                    availableLanguages.first()
                }

                // Load tour detail
                val tourResponse = apiService.getTourDetail(tourId, language)
                if (tourResponse.isSuccessful) {
                    val detail = tourResponse.body()
                    if (detail != null) {
                        // Load points
                        val pointsResponse = apiService.getTourPoints(tourId, language)
                        val tourPoints = if (pointsResponse.isSuccessful) {
                            pointsResponse.body() ?: emptyList()
                        } else {
                            emptyList()
                        }

                        _points.value = tourPoints

                        // Create Tour object from detail
                        val tour = Tour(
                            id = detail.id,
                            slug = detail.slug,
                            title = mapOf(language to detail.title),
                            descriptionPreview = mapOf(language to detail.description),
                            completionMessage = detail.completionMessage?.let { mapOf(language to it) },
                            busInfo = detail.busInfo?.let { mapOf(language to it) },
                            city = detail.city,
                            durationMinutes = detail.durationMinutes,
                            distanceKm = detail.distanceKm,
                            languages = detail.languages,
                            isProtected = detail.isProtected,
                            coverImageUrl = detail.coverImageUrl,
                            coverTrailerUrl = detail.coverTrailerUrl,
                            routePolyline = detail.routePolyline,
                            points = tourPoints,
                            isDownloaded = tourDownloadManager.isTourDownloaded(tourId)
                        )

                        _tour.value = tour
                        _isDownloaded.value = tour.isDownloaded
                        _hasAccess.value = !detail.isProtected || detail.hasAccess == true
                        _accessExpiresAt.value = detail.accessExpiresAt

                        analyticsService.trackTourViewed(tourId)
                        DebugLogger.d("Loaded tour: ${tour.getDisplayTitle(language)}")
                    }
                } else {
                    _error.value = "Failed to load tour: ${tourResponse.code()}"
                }
            } catch (e: Exception) {
                _error.value = e.message ?: "Unknown error"
                DebugLogger.e("Failed to load tour", e)
            } finally {
                _isLoading.value = false
            }
        }
    }

    fun downloadTour(tourId: String, language: String? = null) {
        viewModelScope.launch {
            val downloadLanguage = language ?: userPreferencesManager.preferredLanguage.first()
            _downloadError.value = null
            analyticsService.trackTourDownloadStarted(tourId)

            try {
                val success = tourDownloadManager.downloadTour(tourId, downloadLanguage)
                if (success) {
                    _isDownloaded.value = true
                    _tour.value = _tour.value?.copy(isDownloaded = true)
                    userPreferencesManager.addDownloadedTour(tourId)
                    analyticsService.trackTourDownloadCompleted(tourId)
                } else {
                    _downloadError.value = "Download failed"
                }
            } catch (e: Exception) {
                _downloadError.value = e.message ?: "Download failed"
            }
        }
    }

    fun redeemCode(tourId: String, code: String) {
        if (code.isBlank() || _isRedeeming.value) return
        viewModelScope.launch {
            _isRedeeming.value = true
            _redeemError.value = null
            try {
                val response = apiService.validateVoucher(VoucherRequest(code.trim(), tourId))
                if (response.isSuccessful) {
                    loadTour(tourId, lastLanguages)
                } else {
                    val message = response.errorBody()?.string().orEmpty()
                    _redeemError.value = when {
                        response.code() == 409 -> RedeemError.ALREADY_UNLOCKED
                        message.contains("expired") -> RedeemError.EXPIRED
                        message.contains("maximum usage") -> RedeemError.USED_UP
                        message.contains("different tour") -> RedeemError.OTHER_TOUR
                        else -> RedeemError.INVALID
                    }
                }
            } catch (e: Exception) {
                DebugLogger.e("Failed to redeem code", e)
                _redeemError.value = RedeemError.NETWORK
            } finally {
                _isRedeeming.value = false
            }
        }
    }

    fun clearRedeemError() {
        _redeemError.value = null
    }

    fun clearDownloadError() {
        _downloadError.value = null
    }

    fun deleteTour(tourId: String) {
        viewModelScope.launch {
            if (tourDownloadManager.deleteTour(tourId)) {
                _isDownloaded.value = false
                _tour.value = _tour.value?.copy(isDownloaded = false)
                userPreferencesManager.removeDownloadedTour(tourId)
            }
        }
    }
}

enum class RedeemError { INVALID, EXPIRED, USED_UP, OTHER_TOUR, ALREADY_UNLOCKED, NETWORK }
