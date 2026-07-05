import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export default class ErrorBoundary extends React.Component {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Something went wrong' };
  }

  componentDidCatch(error, info) {
    // Surface for debugging; a crash-reporting service (e.g. Sentry) would hook in here.
    console.warn('ErrorBoundary caught:', error, info);
  }

  reset = () => this.setState({ hasError: false, message: '' });

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={s.wrap}>
        <Text style={s.paw}>🐾</Text>
        <Text style={s.title}>Something went wrong</Text>
        <Text style={s.sub}>The app hit an unexpected error. Try again — your data is safe.</Text>
        <TouchableOpacity style={s.btn} onPress={this.reset} activeOpacity={0.85}>
          <Text style={s.btnTxt}>Reload</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const s = StyleSheet.create({
  wrap:   { flex: 1, backgroundColor: '#080a09', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  paw:    { fontSize: 48, marginBottom: 16 },
  title:  { color: '#eef2ee', fontSize: 20, fontWeight: '700', marginBottom: 8 },
  sub:    { color: '#7a8a7a', fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 28 },
  btn:    { backgroundColor: '#72e85c', borderRadius: 14, paddingHorizontal: 32, paddingVertical: 14 },
  btnTxt: { color: '#080a09', fontSize: 15, fontWeight: '800' },
});
