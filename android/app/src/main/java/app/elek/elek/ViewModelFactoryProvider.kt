package app.elek.elek

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import app.elek.elek.auth.PasswordViewModelFactory

object ViewModelFactoryProvider {
    fun providePasswordViewModelFactory(context: Context): PasswordViewModelFactory {
        return PasswordViewModelFactory(context.dataStore)
    }
}
