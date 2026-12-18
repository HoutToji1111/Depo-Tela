import { createElement, useMemo, useState } from 'react';
import { Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import type { Field, Options, RecordRow } from '../types';
import { PrimaryButton } from '../components/ui';

function optionList(source: string | undefined, options: Options | null) {
  if (source === 'roles') return [{ value: 'admin', label: 'Admin' }, { value: 'operation', label: 'Operation' }];
  if (!source || !options) return [];
  const raw = options[source as keyof Options] || [];
  return (raw as Array<string | { id: number; label: string }>).map((item) =>
    typeof item === 'string' ? { value: item, label: item } : { value: String(item.id), label: item.label }
  );
}

function Select({
  value,
  choices,
  onChange,
}: {
  value: string;
  choices: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  if (Platform.OS === 'web') {
    return createElement(
      'select',
      {
        value,
        onChange: (event: { target: { value: string } }) => onChange(event.target.value),
        className: 'w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm',
      },
      [
        createElement('option', { key: '', value: '' }, '-- Select --'),
        ...choices.map((choice) =>
          createElement('option', { key: choice.value, value: choice.value }, choice.label)
        ),
      ]
    );
  }
  return (
    <View className="flex-row flex-wrap gap-2">
      {choices.map((choice) => {
        const active = value === choice.value;
        return (
          <TouchableOpacity
            key={choice.value}
            className={`rounded-full border px-3 py-1 ${active ? 'border-brand bg-brand' : 'border-slate-300 bg-white'}`}
            onPress={() => onChange(choice.value)}
          >
            <Text className={active ? 'text-white' : 'text-navy'}>{choice.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function FormModal({
  title,
  fields,
  record,
  options,
  error,
  onClose,
  onSave,
}: {
  title: string;
  fields: Field[];
  record: RecordRow | null;
  options: Options | null;
  error: string;
  onClose: () => void;
  onSave: (body: Record<string, string>) => void;
}) {
  const initial = useMemo(() => {
    const values: Record<string, string> = {};
    for (const field of fields) {
      if (field.type === 'password') values[field.key] = '';
      else if (!record && field.today) values[field.key] = new Date().toISOString().slice(0, 10);
      else values[field.key] = record?.[field.key] == null ? '' : String(record[field.key]);
    }
    return values;
  }, [fields, record]);

  const [values, setValues] = useState(initial);

  return (
    <Modal visible animationType="fade" transparent>
      <View className="flex-1 items-center justify-center bg-black/40 px-3 py-6">
        <View className="max-h-[90%] w-full max-w-[440px] rounded-[10px] bg-white p-5">
          <Text className="mb-3 text-lg font-bold text-navy">{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            {fields.map((field) => {
              const optional = Boolean(record && field.optionalOnEdit);
              const label = optional ? `${field.label} (leave blank to keep)` : field.label + (field.required ? ' *' : '');
              if (field.type === 'select') {
                return (
                  <View key={field.key} className="mb-2">
                    <Text className="mb-1 text-[13px] font-semibold text-slate-700">{label}</Text>
                    <Select
                      value={values[field.key]}
                      choices={optionList(field.source, options)}
                      onChange={(value) => setValues((cur) => ({ ...cur, [field.key]: value }))}
                    />
                  </View>
                );
              }
              return (
                <View key={field.key} className="mb-2">
                  <Text className="mb-1 text-[13px] font-semibold text-slate-700">{label}</Text>
                  <TextInput
                    className="rounded-md border border-slate-300 px-2.5 py-2 text-sm"
                    value={values[field.key]}
                    onChangeText={(text) => setValues((cur) => ({ ...cur, [field.key]: text }))}
                    secureTextEntry={field.type === 'password'}
                    autoCapitalize={field.type === 'email' || field.type === 'password' ? 'none' : 'sentences'}
                    keyboardType={field.type === 'email' ? 'email-address' : 'default'}
                  />
                </View>
              );
            })}
            {error ? <Text className="mb-2 mt-1 text-sm text-red-700">{error}</Text> : null}
            <View className="mt-4 flex-row justify-end gap-2">
              <TouchableOpacity className="rounded-md border border-slate-300 px-3.5 py-2" onPress={onClose}>
                <Text className="text-sm text-navy">Cancel</Text>
              </TouchableOpacity>
              <PrimaryButton
                compact
                label="Save"
                onPress={() => {
                  const body: Record<string, string> = {};
                  for (const field of fields) {
                    const val = values[field.key] ?? '';
                    if (field.optionalOnEdit && record && !val) continue;
                    body[field.key] = val;
                  }
                  onSave(body);
                }}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
