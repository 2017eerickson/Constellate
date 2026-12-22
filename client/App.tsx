import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFonts, SyneMono_400Regular } from '@expo-google-fonts/syne-mono';
import { Megrim_400Regular } from '@expo-google-fonts/megrim';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { configureGoogleSignIn } from './src/services/auth';
import SignInScreen from './src/screens/SignInScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import HomeScreen from './src/screens/HomeScreen';
import PartnersScreen from './src/screens/PartnersScreen';
import ConstellationScreen from './src/screens/ConstellationScreen';
import ConnectScreen from './src/screens/ConnectScreen';
import PartnerDetailScreen from './src/screens/PartnerDetailScreen';
import PlanetScreen from './src/screens/PlanetScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import JournalScreen from './src/screens/JournalScreen';
import PetHomeScreen from './src/screens/PetHomeScreen';
import ActivityHistoryScreen from './src/screens/ActivityHistoryScreen';


type AuthStackParamList = {
  SignIn: undefined;
  Onboarding: undefined;
};

type MainStackParamList = {
  Tabs: undefined;
  Connect: undefined;
  PartnerDetail: { partnershipId: number };
  Planet: { partnershipId: number };
  Journal: { partnershipId: number; partnerName: string };
  PetHome: { partnershipId: number };
  ActivityHistory: { partnershipId: number };
  Settings: undefined;

};

type TabParamList = {
  Home: undefined;
  Constellation: undefined;
  Partners: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#000',
        tabBarInactiveTintColor: '#999',
        tabBarStyle: { paddingBottom: 8, paddingTop: 8, height: 60 },
      }}
    >
      <Tab.Screen name="Constellation" component={ConstellationScreen} options={{ tabBarButtonTestID: 'constellation-tab' }} />
      <Tab.Screen name="Partners" component={PartnersScreen} options={{ tabBarButtonTestID: 'partners-tab' }}   />
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarButtonTestID: 'home-tab' }} />
    </Tab.Navigator>
  );
}

function AppNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="SignIn" component={SignInScreen} />
      </Stack.Navigator>
    );
  }

  if (!user.onboarding_complete) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <MainStack.Navigator screenOptions={{ headerShown: false }}>
      <MainStack.Screen name="Tabs" component={MainTabs} />
      <MainStack.Screen
        name="Connect"
        component={ConnectScreen}
        options={{ presentation: 'modal', headerShown: true, headerTitle: '' }}
      />
      <MainStack.Screen
        name="PartnerDetail"
        component={PartnerDetailScreen}
        options={{
          headerShown: true,
          headerTitle: '',
          headerTransparent: true,
          headerTintColor: '#fff',
          headerTitleStyle: { fontFamily: 'SyneMono_400Regular' },
        }}
      />
      <MainStack.Screen
        name="Planet"
        component={PlanetScreen}
        options={{ headerShown: true, headerTitle: '', headerTransparent: true, headerTintColor: '#fff', animation: 'fade' }}
      />
      <MainStack.Screen
        name="Journal"
        component={JournalScreen}
        options={{ headerShown: true, headerTitle: '', headerTransparent: true, headerTintColor: '#fff' }}
      />
      <MainStack.Screen
        name="PetHome"
        component={PetHomeScreen}
        options={{ headerShown: true, headerTitle: '', headerTransparent: true, headerTintColor: '#fff' }}
      />
      <MainStack.Screen
        name="ActivityHistory"
        component={ActivityHistoryScreen}
        options={{ headerShown: true, headerTitle: '', headerTransparent: true, headerTintColor: '#fff' }}
      />
      <MainStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ headerShown: true, headerTitle: 'Settings' }}
      />

    </MainStack.Navigator>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({ SyneMono_400Regular, Megrim_400Regular });

  useEffect(() => {
    configureGoogleSignIn();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <NavigationContainer>
          <AppNavigator />
        </NavigationContainer>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});
