import { Link, router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Button, Input, colors } from '../../components/ui';
import { useAuth } from '../../lib/auth';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await login(email, password);
      router.replace('/(app)');
    } catch (e: any) {
      Alert.alert('Sign in failed', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={s.wrap}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text style={s.logo}>🛟 Nestward360</Text>
      <Text style={s.tag}>Your circle, always in sight</Text>
      <Input
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={s.field}
      />
      <Input
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={s.field}
      />
      <Button title="Sign in" onPress={submit} loading={busy} style={s.field} />
      <Link href="/(auth)/register" style={s.link}>
        New here? Create an account
      </Link>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.bg },
  logo: { fontSize: 34, fontWeight: '800', textAlign: 'center', color: colors.text },
  tag: { textAlign: 'center', color: colors.muted, marginBottom: 32, marginTop: 6 },
  field: { marginBottom: 12 },
  link: { textAlign: 'center', color: colors.primary, marginTop: 16, fontWeight: '600' },
});
