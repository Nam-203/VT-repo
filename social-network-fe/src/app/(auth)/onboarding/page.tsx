import type { Metadata } from 'next';
import { OnboardingForm } from '../_components/OnboardingForm';

export const metadata: Metadata = {
  title: 'Hoàn thiện hồ sơ',
};

export default function OnboardingPage() {
  return <OnboardingForm />;
}
