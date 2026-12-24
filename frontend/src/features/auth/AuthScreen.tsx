import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ApiError } from '../../app/client';
import { useAuth } from './AuthContext';
import { Notice, PrimaryButton } from '../../shared/ui';

export function AuthScreen() {
  const { signIn, signUp, error, setError } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      if (mode === 'in') await signIn(email.trim(), password);
      else {
        if (password !== confirm) {
          setError('Passwords do not match');
          return;
        }
        await signUp(fullName.trim(), email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1 bg-paper" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
      <View className="flex-1 items-center justify-center px-4 py-8">
        <View className="w-full max-w-[420px] rounded-xl bg-white px-5 py-6 shadow-sm sm:px-6 sm:py-7">
          <Text className="text-2xl font-bold text-navy">Depo Tela Gas Station</Text>
          <Text className="mb-4 mt-1 text-slate-500">Sign in with your account.</Text>

          <View className="mb-4 flex-row rounded-lg bg-slate-100 p-1">
            <TouchableOpacity
              className={`flex-1 rounded-md py-2 ${mode === 'in' ? 'bg-white' : ''}`}
              onPress={() => { setMode('in'); setError(''); }}
            >
              <Text className={`text-center font-semibold ${mode === 'in' ? 'text-navy' : 'text-slate-500'}`}>Sign in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className={`flex-1 rounded-md py-2 ${mode === 'up' ? 'bg-white' : ''}`}
              onPress={() => { setMode('up'); setError(''); }}
            >
              <Text className={`text-center font-semibold ${mode === 'up' ? 'text-navy' : 'text-slate-500'}`}>Create account</Text>
            </TouchableOpacity>
          </View>

          {mode === 'up' ? (
            <>
              <Text className="mb-1 text-sm font-semibold text-slate-700">Full name</Text>
              <TextInput className="mb-3 rounded-lg border border-slate-300 px-3 py-2" value={fullName} onChangeText={setFullName} />
            </>
          ) : null}

          <Text className="mb-1 text-sm font-semibold text-slate-700">Email</Text>
          <TextInput
            className="mb-3 rounded-lg border border-slate-300 px-3 py-2"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <Text className="mb-1 text-sm font-semibold text-slate-700">Password</Text>
          <TextInput className="rounded-lg border border-slate-300 px-3 py-2" secureTextEntry value={password} onChangeText={setPassword} />
          {mode === 'up' ? (
            <>
              <Text className="mb-1 mt-3 text-sm font-semibold text-slate-700">Confirm password</Text>
              <TextInput className="rounded-lg border border-slate-300 px-3 py-2" secureTextEntry value={confirm} onChangeText={setConfirm} />
            </>
          ) : null}

          <Notice text={error} error />
          <View className="mt-4">
            <PrimaryButton label={busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} disabled={busy} />
          </View>
        </View>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
