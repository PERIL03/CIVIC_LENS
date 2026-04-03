import React from 'react';
import { StyleSheet, Text, View, Button, Alert } from 'react-native';

export default function App() {
  const showAlert = () => {
    Alert.alert('Success', 'Civic Lens mobile app is working!');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Civic Lens</Text>
      <Text style={styles.subtitle}>Mobile App Test</Text>
      <Button title="Test App" onPress={showAlert} />
      <Text style={styles.status}>✅ App loaded successfully</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#007bff',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 18,
    color: '#666',
    marginBottom: 30,
  },
  status: {
    fontSize: 16,
    color: '#28a745',
    marginTop: 20,
  },
});
