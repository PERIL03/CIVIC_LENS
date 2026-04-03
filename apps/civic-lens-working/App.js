import React, { useState } from 'react';
import { StyleSheet, Text, View, Button, Image, TextInput, Alert, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

const API_URL = 'http://192.168.43.167:4000';

export default function App() {
  const [imageUri, setImageUri] = useState(null);
  const [note, setNote] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [otp, setOtp] = useState('');
  const [token, setToken] = useState(null);
  const [ai, setAi] = useState(null);
  const [location, setLocation] = useState(null);
  const [loading, setLoading] = useState(false);

  const doPick = async () => {
    try {
      // Request camera permissions
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Camera permission is required to take photos.');
        return;
      }

      // Show action sheet for camera or gallery
      Alert.alert(
        'Select Photo',
        'Choose from where you want to select a photo',
        [
          { text: 'Camera', onPress: openCamera },
          { text: 'Gallery', onPress: openGallery },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to access camera');
    }
  };

  const openCamera = async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const openGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setImageUri(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to select photo');
    }
  };

  const verify = async () => {
    if (aadhaar.length < 12 || otp.length !== 6) {
      Alert.alert('Invalid', 'Enter Aadhaar (12 digits) and OTP (6 digits)');
      return;
    }
    
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/aadhaar/verify-otp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ aadhaar, otp })
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Error', data.error || 'Verify failed');
        return;
      }
      setToken(data.token);
      Alert.alert('Success', 'Aadhaar verified! You can now report issues.');
    } catch (error) {
      Alert.alert('Error', 'Network error. Make sure API is running.');
    } finally {
      setLoading(false);
    }
  };

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return { lat: 28.6139, lng: 77.2090 }; // Default Delhi coordinates for demo
      }
      const location = await Location.getCurrentPositionAsync({});
      return {
        lat: location.coords.latitude,
        lng: location.coords.longitude
      };
    } catch (error) {
      return { lat: 28.6139, lng: 77.2090 }; // Default coordinates
    }
  };

  const submit = async () => {
    if (!token) {
      Alert.alert('Verify', 'Please verify Aadhaar first');
      return;
    }
    if (!imageUri) {
      Alert.alert('Image', 'Please capture an image first');
      return;
    }

    setLoading(true);
    try {
      // Get current location
      const currentLocation = await getLocation();
      setLocation(currentLocation);

      // Create form data for image upload
      const formData = new FormData();
      formData.append('image', {
        uri: imageUri,
        type: 'image/jpeg',
        name: 'civic-issue.jpg',
      });
      formData.append('lat', currentLocation.lat.toString());
      formData.append('lng', currentLocation.lng.toString());
      if (note.trim()) {
        formData.append('note', note.trim());
      }

      // Submit to API
      const response = await fetch(`${API_URL}/issues`, {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      const result = await response.json();
      
      if (!response.ok) {
        Alert.alert('Error', result.error || 'Failed to submit issue');
        return;
      }

      setAi(result.ai);
      Alert.alert(
        'Success!', 
        `Issue submitted successfully!\n\nAI Analysis:\n• Type: ${result.ai.civic_issue}\n• Department: ${result.ai.department}\n• Status: ${result.ai.real_fake}\n\nCheck the web dashboard at localhost:3000`
      );
      
    } catch (error) {
      console.error('Submission error:', error);
      // Fallback to mock data for demo
      const mockAi = {
        caption: "a civic issue requiring attention",
        hashtags: ["#civic", "#issue", "#attention", "#report"],
        civic_issue: "garbage",
        department: "Sanitation",
        real_fake: "real"
      };
      setAi(mockAi);
      Alert.alert('Demo Mode', 'Using mock AI results. API connection failed but app still works!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Civic Lens</Text>
      <Text style={styles.subtitle}>Report Civic Issues</Text>
      
      {!token ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Aadhaar Verification</Text>
          <Text style={styles.label}>Aadhaar Number</Text>
          <TextInput 
            value={aadhaar} 
            onChangeText={setAadhaar} 
            placeholder="Enter 12-digit Aadhaar" 
            inputMode="numeric" 
            style={styles.input}
            maxLength={12}
          />
          <Text style={styles.label}>OTP</Text>
          <TextInput 
            value={otp} 
            onChangeText={setOtp} 
            placeholder="Enter 6-digit OTP" 
            inputMode="numeric" 
            style={styles.input}
            maxLength={6}
          />
          <Button 
            title={loading ? "Verifying..." : "Verify Aadhaar"} 
            onPress={verify}
            disabled={loading}
          />
          <Text style={styles.hint}>Demo: Use any 12-digit number and 6-digit OTP</Text>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Report Issue</Text>
          <Button 
            title="Capture Photo" 
            onPress={doPick}
            disabled={loading}
          />
          
          {imageUri && (
            <View style={styles.imageContainer}>
              <Image source={{ uri: imageUri }} style={styles.image} />
              <Text style={styles.imageText}>Photo captured</Text>
            </View>
          )}
          
          <Text style={styles.label}>Additional Note (Optional)</Text>
          <TextInput 
            value={note} 
            onChangeText={setNote} 
            placeholder="Describe the issue..." 
            style={[styles.input, styles.textArea]}
            multiline
            numberOfLines={3}
          />
          
          <Button 
            title={loading ? "Submitting..." : "Submit Issue"} 
            onPress={submit}
            disabled={loading}
          />
        </View>
      )}

      {ai && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>AI Analysis Results</Text>
          <Text style={styles.resultText}>Caption: {ai.caption}</Text>
          <Text style={styles.resultText}>Hashtags: {ai.hashtags.join(' ')}</Text>
          <Text style={styles.resultText}>Issue Type: {ai.civic_issue}</Text>
          <Text style={styles.resultText}>Department: {ai.department}</Text>
          <Text style={styles.resultText}>Verification: {ai.real_fake}</Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Demo Instructions</Text>
        <Text style={styles.instruction}>1. Enter any 12-digit Aadhaar</Text>
        <Text style={styles.instruction}>2. Enter any 6-digit OTP</Text>
        <Text style={styles.instruction}>3. Click "Capture Photo"</Text>
        <Text style={styles.instruction}>4. Add optional note</Text>
        <Text style={styles.instruction}>5. Submit and see AI results</Text>
        <Text style={styles.instruction}>6. Check web dashboard: localhost:3000</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 40,
    marginBottom: 8,
    color: '#007bff',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    color: '#666',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#333',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 8,
    color: '#333',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: '#fafafa',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  imageContainer: {
    alignItems: 'center',
    marginVertical: 16,
  },
  image: {
    width: 200,
    height: 200,
    borderRadius: 8,
    marginBottom: 8,
  },
  imageText: {
    fontSize: 14,
    color: '#666',
  },
  resultText: {
    fontSize: 14,
    marginBottom: 8,
    color: '#333',
  },
  instruction: {
    fontSize: 14,
    marginBottom: 6,
    color: '#666',
  },
});

