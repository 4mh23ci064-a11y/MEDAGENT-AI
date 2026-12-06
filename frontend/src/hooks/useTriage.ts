import { useState, useCallback } from 'react';
import { api } from '../lib/api';

export interface TriageState {
  step: number;
  primarySymptom: string;
  durationDays: number;
  severity: number;
  selectedRedFlags: string[];
  selectedAssociated: string[];
  evaluationResult: any | null;
  isLoading: boolean;
  error: string | null;
}

export function useTriage(patientContext?: any) {
  const [state, setState] = useState<TriageState>({
    step: 1,
    primarySymptom: '',
    durationDays: 1,
    severity: 5,
    selectedRedFlags: [],
    selectedAssociated: [],
    evaluationResult: null,
    isLoading: false,
    error: null
  });

  const setPrimarySymptom = (s: string) => setState((prev) => ({ ...prev, primarySymptom: s }));
  const setDurationDays = (d: number) => setState((prev) => ({ ...prev, durationDays: d }));
  const setSeverity = (s: number) => setState((prev) => ({ ...prev, severity: s }));
  
  const toggleRedFlag = (flag: string) => {
    setState((prev) => {
      const exists = prev.selectedRedFlags.includes(flag);
      return {
        ...prev,
        selectedRedFlags: exists
          ? prev.selectedRedFlags.filter((f) => f !== flag)
          : [...prev.selectedRedFlags, flag]
      };
    });
  };

  const toggleAssociated = (item: string) => {
    setState((prev) => {
      const exists = prev.selectedAssociated.includes(item);
      return {
        ...prev,
        selectedAssociated: exists
          ? prev.selectedAssociated.filter((f) => f !== item)
          : [...prev.selectedAssociated, item]
      };
    });
  };

  const nextStep = () => setState((prev) => ({ ...prev, step: Math.min(prev.step + 1, 4) }));
  const prevStep = () => setState((prev) => ({ ...prev, step: Math.max(prev.step - 1, 1) }));

  const submitTriage = useCallback(async (followUpAnswers?: Record<string, string>, language: string = 'en') => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));
    try {
      const result = await api.evaluateTriage({
        primary_symptom: state.primarySymptom || 'General symptom consultation',
        duration_days: state.durationDays,
        severity: state.severity,
        red_flag_symptoms: state.selectedRedFlags,
        associated_symptoms: state.selectedAssociated,
        follow_up_answers: followUpAnswers || {},
        patient_context: patientContext || {},
        language
      });
      setState((prev) => ({ ...prev, evaluationResult: result, isLoading: false, step: 4 }));
    } catch (err: any) {
      setState((prev) => ({ ...prev, error: err.message, isLoading: false }));
    }
  }, [state, patientContext]);

  const resetTriage = () => {
    setState({
      step: 1,
      primarySymptom: '',
      durationDays: 1,
      severity: 5,
      selectedRedFlags: [],
      selectedAssociated: [],
      evaluationResult: null,
      isLoading: false,
      error: null
    });
  };

  return {
    state,
    setPrimarySymptom,
    setDurationDays,
    setSeverity,
    toggleRedFlag,
    toggleAssociated,
    nextStep,
    prevStep,
    submitTriage,
    resetTriage
  };
}
