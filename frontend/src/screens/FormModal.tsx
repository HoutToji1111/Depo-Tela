import { createElement, useMemo, useState } from 'react';
import { Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import type { Field, Options, RecordRow } from '../types';
import { PrimaryButton } from '../components/ui';
import { formatDate, todayDisplay } from '../dates';

function optionList(source: string | undefined, options: Options | null, customerType?: string) {
  if (source === 'roles') return [{ value: 'admin', label: 'Admin' }, { value: 'operation', label: 'Operation' }];
  if (source === 'wholesaleCustomers' || (source === 'customers' && customerType === 'wholesale')) {
    return (options?.wholesaleCustomers || []).map((item) => ({ value: String(item.id), label: item.label }));
  }
  if (!source || !options) return [];
  const raw = options[source as keyof Options] || [];
  return (raw as (string | { id: number | string; label: string })[]).map((item) =>
    typeof item === 'string' ? { value: item, label: item } : { value: String(item.id), label: item.label }
  );
}

function priceForFuel(fuelType: string, customerType: string, options: Options | null) {
  const match = options?.prices.find((item) => item.fuelType === fuelType && item.customerType === customerType);
  return match ? String(match.pricePerLiter) : '';
}

function totalPay(liters: string, price: string, customerType = 'vehicle') {
  const qty = Number(liters);
  const amount = Number(price);
  if (!Number.isFinite(qty) || !Number.isFinite(amount) || liters.trim() === '' || price.trim() === '') return '';
  const unit = customerType === 'wholesale' ? amount / 30 : amount;
  return String(Math.round(qty * unit * 100) / 100);
}

function litersFromCans(cans: string) {
  const qty = Number(cans);
  if (!Number.isFinite(qty) || cans.trim() === '') return '';
  return String(Math.round(qty * 30 * 100) / 100);
}

function totalFromCans(cans: string, price: string) {
  const qty = Number(cans);
  const amount = Number(price);
  if (!Number.isFinite(qty) || !Number.isFinite(amount) || cans.trim() === '' || price.trim() === '') return '';
  return String(Math.round(qty * amount * 100) / 100);
}

function grandTotal(total1: string, total2: string) {
  const first = Number(total1 || 0);
  const second = Number(total2 || 0);
  if (!Number.isFinite(first) && !Number.isFinite(second)) return '';
  return String(Math.round(((Number.isFinite(first) ? first : 0) + (Number.isFinite(second) ? second : 0)) * 100) / 100);
}

function applyWholesaleTotals(values: Record<string, string>, options: Options | null): Record<string, string> {
  const price1 = priceForFuel(values.fuelType || '', 'wholesale', options) || values.pricePerLiter || '';
  const price2 = values.fuelType2 ? (priceForFuel(values.fuelType2, 'wholesale', options) || values.pricePerLiter2 || '') : '';
  const total1 = totalFromCans(values.fuelCans || '', price1);
  const total2 = values.fuelType2 ? totalFromCans(values.fuelCans2 || '', price2) : '';
  return {
    ...values,
    pricePerLiter: price1,
    liters: litersFromCans(values.fuelCans || ''),
    totalPay1: total1,
    pricePerLiter2: price2,
    liters2: values.fuelType2 ? litersFromCans(values.fuelCans2 || '') : '',
    totalPay2: total2,
    totalPay: grandTotal(total1, total2),
  };
}

function Select({
  value,
  choices,
  onChange,
  disabled,
}: {
  value: string;
  choices: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  if (Platform.OS === 'web') {
    return createElement(
      'select',
      {
        value,
        disabled,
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
            onPress={() => { if (!disabled) onChange(choice.value); }}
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
      else if (!record && field.today) values[field.key] = todayDisplay();
      else if (field.type === 'date') values[field.key] = formatDate(record?.[field.key]);
      else values[field.key] = record?.[field.key] == null ? '' : String(record[field.key]);
    }
    if (fields.some((field) => field.key === 'customerType')) {
      const customerId = values.customerId || '';
      const wholesale = options?.wholesaleCustomers.some((item) => String(item.id) === customerId);
      values.customerType = wholesale ? 'wholesale' : (values.customerType || 'vehicle');
    }
    if (fields.some((field) => field.key === 'fuelCans')) {
      Object.assign(values, applyWholesaleTotals(values, options));
    } else if (fields.some((field) => field.key === 'liters')) {
      const price = priceForFuel(values.fuelType || '', values.customerType || 'vehicle', options) || values.pricePerLiter || '';
      values.pricePerLiter = price;
      values.totalPay = totalPay(values.liters || '', price, values.customerType || 'vehicle');
    }
    return values;
  }, [fields, record, options]);

  const [values, setValues] = useState(initial);
  const [fetchError, setFetchError] = useState('');
  const width = useWindowDimensions().width;
  const wholesaleOrder = fields.some((field) => field.key === 'fuelCans2');
  const twoColumns = wholesaleOrder && width >= 720;
  const fieldByKey = (key: string) => fields.find((field) => field.key === key);

  function applyFuel(fuelType: string, customerType = values.customerType || 'vehicle', slot: 1 | 2 = 1) {
    const wholesaleOrder = fields.some((field) => field.key === 'fuelCans');
    if (wholesaleOrder) {
      setValues((cur) => {
        const next = applyWholesaleTotals({
          ...cur,
          ...(slot === 2 ? { fuelType2: fuelType } : { fuelType }),
        }, options);
        const missing = (slot === 2 ? next.fuelType2 : next.fuelType) && !(slot === 2 ? next.pricePerLiter2 : next.pricePerLiter);
        setFetchError(missing ? 'No price found for this fuel type' : '');
        return next;
      });
      return;
    }
    const price = priceForFuel(fuelType, customerType, options);
    setFetchError(fuelType && !price ? 'No price found for this fuel type' : '');
    setValues((cur) => ({
      ...cur,
      fuelType,
      pricePerLiter: price,
      totalPay: totalPay(cur.liters || '', price, customerType),
    }));
  }

  function applyCans(fuelCans: string, slot: 1 | 2 = 1) {
    setValues((cur) => applyWholesaleTotals({
      ...cur,
      ...(slot === 2 ? { fuelCans2: fuelCans } : { fuelCans }),
    }, options));
  }

  function applyCustomerType(customerType: string) {
    setValues((cur) => {
      const price = priceForFuel(cur.fuelType || '', customerType, options);
      setFetchError(cur.fuelType && !price ? 'No price found for this fuel type' : '');
      return {
        ...cur,
        customerType,
        customerId: '',
        pricePerLiter: price,
        totalPay: totalPay(cur.liters || '', price, customerType),
      };
    });
  }

  function applyLiters(liters: string) {
    setValues((cur) => ({
      ...cur,
      liters,
      totalPay: totalPay(liters, cur.pricePerLiter || '', cur.customerType || 'vehicle'),
    }));
  }

  function renderField(field: Field, labelOverride?: string) {
    const optional = Boolean(record && field.optionalOnEdit);
    const fieldLabel = labelOverride || (field.key === 'pricePerLiter' && values.customerType === 'wholesale'
      ? 'Price per 30L (៛)'
      : field.label);
    const label = optional ? `${fieldLabel} (leave blank to keep)` : fieldLabel + (field.required ? ' *' : '');
    if (field.type === 'select') {
      return (
        <View key={field.key} className="mb-2">
          <Text className="mb-1 text-[13px] font-semibold text-slate-700">{label}</Text>
          <Select
            value={values[field.key]}
            choices={optionList(field.source, options, values.customerType)}
            disabled={field.readOnly}
            onChange={(value) => {
              if (field.key === 'fuelType' && (fields.some((item) => item.key === 'liters') || fields.some((item) => item.key === 'fuelCans'))) applyFuel(value);
              else if (field.key === 'fuelType2') applyFuel(value, 'wholesale', 2);
              else if (field.key === 'customerType') applyCustomerType(value);
              else setValues((cur) => ({ ...cur, [field.key]: value }));
            }}
          />
        </View>
      );
    }
    return (
      <View key={field.key} className="mb-2">
        <Text className="mb-1 text-[13px] font-semibold text-slate-700">{label}</Text>
        <TextInput
          className={`rounded-md border border-slate-300 px-2.5 py-2 text-sm ${field.readOnly ? 'bg-slate-100' : ''}`}
          value={values[field.key]}
          onChangeText={(text) => {
            if (field.key === 'fuelCans') applyCans(text);
            else if (field.key === 'fuelCans2') applyCans(text, 2);
            else if (field.key === 'liters') applyLiters(text);
            else setValues((cur) => ({ ...cur, [field.key]: text }));
          }}
          editable={!field.readOnly}
          secureTextEntry={field.type === 'password'}
          autoCapitalize={field.type === 'email' || field.type === 'password' ? 'none' : 'sentences'}
          placeholder={field.type === 'date' ? 'DD/MM/YYYY' : undefined}
          keyboardType={field.type === 'email' ? 'email-address' : field.type === 'number' ? 'decimal-pad' : 'default'}
        />
      </View>
    );
  }

  const fuelColumn = (slot: 1 | 2) => {
    const keys = slot === 1
      ? [
          ['fuelType', 'Fuel type'],
          ['fuelCans', 'Fuel cans'],
          ['liters', 'Liters'],
          ['pricePerLiter', 'Price per 30L (៛)'],
          ['totalPay1', 'Total (៛)'],
        ]
      : [
          ['fuelType2', 'Fuel type'],
          ['fuelCans2', 'Fuel cans'],
          ['liters2', 'Liters'],
          ['pricePerLiter2', 'Price per 30L (៛)'],
          ['totalPay2', 'Total (៛)'],
        ];
    return (
      <View className={`rounded-lg border border-slate-200 p-3 ${twoColumns ? 'min-w-0 flex-1' : ''}`}>
        <Text className="mb-2 text-sm font-bold text-navy">{slot === 1 ? 'Fuel type 1' : 'Fuel type 2'}</Text>
        {keys.map(([key, label]) => {
          const field = fieldByKey(key);
          return field ? renderField(field, label) : null;
        })}
      </View>
    );
  };

  return (
    <Modal visible animationType="fade" transparent>
      <View className="flex-1 items-center justify-center bg-black/40 px-3 py-6">
        <View className={`max-h-[90%] w-full rounded-[10px] bg-white p-5 ${wholesaleOrder ? 'max-w-[760px]' : 'max-w-[440px]'}`}>
          <Text className="mb-3 text-lg font-bold text-navy">{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            {wholesaleOrder ? (
              <>
                <View className="mb-3 items-center">
                  <View className="w-full max-w-[360px]">
                    {fieldByKey('customerId') ? renderField(fieldByKey('customerId')!) : null}
                    {fieldByKey('orderDate') ? renderField(fieldByKey('orderDate')!) : null}
                  </View>
                </View>
                <View className={twoColumns ? 'flex-row gap-3' : 'gap-3'}>
                  {fuelColumn(1)}
                  {fuelColumn(2)}
                </View>
                <View className="mt-3 items-center">
                  <View className="w-full max-w-[360px]">
                    {fieldByKey('totalPay') ? renderField(fieldByKey('totalPay')!) : null}
                  </View>
                </View>
              </>
            ) : fields.map((field) => renderField(field))}
            {fetchError || error ? <Text className="mb-2 mt-1 text-sm text-red-700">{fetchError || error}</Text> : null}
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
                    if (field.key === 'customerType') continue;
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
