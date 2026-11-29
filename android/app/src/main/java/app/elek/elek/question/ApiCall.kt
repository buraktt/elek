package app.elek.elek.question

import app.elek.elek.data.ApiException
import kotlinx.coroutines.CancellationException

/** Runs an API call and returns its outcome; unlike `runCatching` it never swallows coroutine cancellation. */
internal suspend fun <T> apiCall(block: suspend () -> T): Result<T> = try {
    Result.success(block())
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    Result.failure(e)
}

internal fun Throwable.apiCode(): String? = (this as? ApiException)?.code

internal const val CODE_NOT_VOTED = "NOT_VOTED"
internal const val CODE_BADGE_NOT_SATISFIED = "BADGE_NOT_SATISFIED"
