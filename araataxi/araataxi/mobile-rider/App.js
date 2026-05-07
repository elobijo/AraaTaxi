import 'react-native-gesture-handler'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { StatusBar } from 'expo-status-bar'
import HomeScreen from './src/screens/HomeScreen'
import BookRideScreen from './src/screens/BookRideScreen'
import EmergencyScreen from './src/screens/EmergencyScreen'
import RideStatusScreen from './src/screens/RideStatusScreen'
import LoginScreen from './src/screens/LoginScreen'
import HistoryScreen from './src/screens/HistoryScreen'
import { AuthProvider, useAuth } from './src/auth'

const Stack = createNativeStackNavigator()

function RootNav() {
  const { token, hydrated } = useAuth()
  if (!hydrated) return null
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: '#f97316' }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: 'bold' } }}>
      {!token ? (
        <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'AraaTaxi 🇸🇸' }} />
      ) : (
        <>
          <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'AraaTaxi' }} />
          <Stack.Screen name="BookRide" component={BookRideScreen} options={{ title: 'Book a ride' }} />
          <Stack.Screen name="Emergency" component={EmergencyScreen} options={{ title: '🚨 Emergency · Ambulance', headerStyle: { backgroundColor: '#dc2626' } }} />
          <Stack.Screen name="RideStatus" component={RideStatusScreen} options={{ title: 'Trip in progress' }} />
          <Stack.Screen name="History" component={HistoryScreen} options={{ title: 'My trips' }} />
        </>
      )}
    </Stack.Navigator>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <RootNav />
      </NavigationContainer>
    </AuthProvider>
  )
}
