import { TextField } from '@/components';

import { LIMITS, type ProfileDraft, type ProfileErrors } from '../logic';
import { JobTitlePicker } from './JobTitlePicker';

type Props = {
  draft: ProfileDraft;
  errors: ProfileErrors;
  onChange: (patch: Partial<ProfileDraft>) => void;
};

export function ProfileFields({ draft, errors, onChange }: Props) {
  return (
    <>
      <TextField
        label="Full name"
        value={draft.fullName}
        onChangeText={(fullName) => onChange({ fullName })}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={LIMITS.fullNameMax}
        error={errors.fullName}
      />
      <TextField
        label="Username"
        value={draft.username}
        onChangeText={(username) => onChange({ username })}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
        maxLength={LIMITS.usernameMax + 1}
        helper="Your teammates use it to mention you. Letters, numbers and underscores."
        error={errors.username}
      />
      <JobTitlePicker
        value={draft.jobTitle}
        other={draft.jobTitleOther}
        error={errors.jobTitle}
        onChange={(jobTitle) => onChange({ jobTitle })}
        onChangeOther={(jobTitleOther) => onChange({ jobTitleOther })}
      />
    </>
  );
}
