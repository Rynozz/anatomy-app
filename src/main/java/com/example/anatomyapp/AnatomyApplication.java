package com.example.anatomyapp;

import android.app.Application;
import android.content.Context;

public class AnatomyApplication extends Application {
    private static Context context;

    @Override
    public void onCreate() {
        super.onCreate();
        AnatomyApplication.context = getApplicationContext();
    }

    public static Context getContext() {
        return context;
    }
}