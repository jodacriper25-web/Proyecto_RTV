import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { color } from '../../theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: color.acento,
        tabBarInactiveTintColor: color.tinta2,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Configurar',
          headerTitle: 'RTV-Sim · Escenarios',
          tabBarIcon: ({ color: c, size }) => <Ionicons name="options" size={size} color={c as string} />,
        }}
      />
      <Tabs.Screen
        name="resultados"
        options={{
          title: 'Resultados',
          headerTitle: 'RTV-Sim · Resultados',
          tabBarIcon: ({ color: c, size }) => <Ionicons name="bar-chart" size={size} color={c as string} />,
        }}
      />
    </Tabs>
  );
}
