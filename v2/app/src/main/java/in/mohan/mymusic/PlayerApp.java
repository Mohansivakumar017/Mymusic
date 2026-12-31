package in.mohan.mymusic;

import android.app.Application;
import com.facebook.react.*;
import com.facebook.react.bridge.*;
import com.facebook.react.shell.MainReactPackage;
import com.facebook.react.soloader.OpenSourceMergedSoMapping;
import com.facebook.react.uimanager.ViewManager;
import com.facebook.soloader.SoLoader;
import java.util.*;

public final class PlayerApp extends Application implements ReactApplication {
  private final ReactNativeHost host =
      new ReactNativeHost(this) {
        public boolean getUseDeveloperSupport() {
          return false;
        }

        protected JSEngineResolutionAlgorithm getJSEngineResolutionAlgorithm() {
          return JSEngineResolutionAlgorithm.HERMES;
        }

        protected List<ReactPackage> getPackages() {
          return Arrays.asList(
              new MainReactPackage(),
              new com.horcrux.svg.SvgPackage(),
              new ReactPackage() {
                public List<NativeModule> createNativeModules(ReactApplicationContext context) {
                  return Collections.singletonList(new MusicModule(context));
                }

                public List<ViewManager> createViewManagers(ReactApplicationContext context) {
                  return Arrays.asList(new FrostManager(), new GlassManager(), new ArtManager());
                }
              });
        }
      };

  public ReactNativeHost getReactNativeHost() {
    return host;
  }

  @Override
  public void onCreate() {
    super.onCreate();
    try {
      SoLoader.init(this, OpenSourceMergedSoMapping.INSTANCE);
    } catch (java.io.IOException e) {
      throw new IllegalStateException(e);
    }
  }
}
