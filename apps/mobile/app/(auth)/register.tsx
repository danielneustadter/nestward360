import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { Button, Input, colors } from '../../components/ui';
import { useAuth } from '../../lib/auth';

export default function Register() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await register(email, password, name);
      router.replace('/(app)');
    } catch (e: any) {
      Alert.alert('Registration failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={s.wrap}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={s.title}>Create your account</Text>
      <Text style={s.consent}>
        Your location is shared only with circles you choose to join. Sharing is always
        visible to you and can be paused anytime.
      </Text>
      <Input placeholder="Your name" value={name} onChangeText={setName} style={s.field} />
      <Input
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={s.field}
      />
      <Input
        placeholder="Password (min 8 characters)"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={s.field}
      />
      <Button title="Create account" onPress={submit} loading={busy} style={s.field} />
      <Link href="/(auth)/login" style={s.link}>
        Already have an account? Sign in
      </Link>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'center', color: colors.text, marginBottom: 10 },
  consent: { color: colors.muted, textAlign: 'center', marginBottom: 24, lineHeight: 19 },
  field: { marginBottom: 12 },
  link: { textAlign: 'center', color: colors.primary, marginTop: 16, fontWeight: '600' },
});
