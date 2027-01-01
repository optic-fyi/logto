import {
  type Application,
  type CreateUserImpersonationResponse,
  impersonationApplicationTypes,
} from '@logto/schemas';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import ConfirmModal from '@/ds-components/ConfirmModal';
import FormField from '@/ds-components/FormField';
import Select from '@/ds-components/Select';
import TextInput from '@/ds-components/TextInput';
import useApi, { type RequestError } from '@/hooks/use-api';
import { buildUrl } from '@/utils/url';

import styles from './index.module.scss';
import { getDefaultLaunchUrl, isLaunchUrlValid } from './utils';

type Props = {
  readonly userId: string;
  readonly onClose: () => void;
};

const applicationsPath = buildUrl('api/applications', [
  ['isThirdParty', 'false'],
  ...impersonationApplicationTypes.map((type) => ['types', type]),
]);

/** Lets an admin pick an application and opens it in a new tab, signed in as the user. */
function ImpersonateUserModal({ userId, onClose }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const api = useApi();
  const { data, error } = useSWR<Application[], RequestError>(applicationsPath);
  const [applicationId, setApplicationId] = useState<string>();
  const [launchUrl, setLaunchUrl] = useState('');
  const [isLaunching, setIsLaunching] = useState(false);

  const applications = data?.filter((application) => getDefaultLaunchUrl(application));
  const selected = applications?.find(({ id }) => id === applicationId);
  const isValid = Boolean(selected && isLaunchUrlValid(launchUrl, selected));

  const onLaunch = async () => {
    if (!selected || !isValid || isLaunching) {
      return;
    }

    // Open the tab before the request: browsers block popups that do not directly follow a click
    const tab = window.open('', '_blank');
    setIsLaunching(true);

    try {
      const { url } = await api
        .post(`api/users/${userId}/impersonations`, {
          json: { applicationId: selected.id, launchUrl },
        })
        .json<CreateUserImpersonationResponse>();

      if (tab) {
        // eslint-disable-next-line @silverhand/fp/no-mutation -- the app must not reach the console
        tab.opener = null;
        tab.location.replace(url);
      } else {
        window.location.assign(url);
      }
      onClose();
    } catch (error: unknown) {
      tab?.close();
      throw error;
    } finally {
      setIsLaunching(false);
    }
  };

  return (
    <ConfirmModal
      isOpen
      isLoading={isLaunching}
      isConfirmButtonDisabled={!isValid}
      title="user_details.impersonation.title"
      confirmButtonType="primary"
      confirmButtonText="user_details.impersonation.confirm"
      onCancel={onClose}
      onConfirm={onLaunch}
    >
      <div className={styles.description}>{t('user_details.impersonation.description')}</div>
      <FormField isRequired title="user_details.impersonation.application">
        <Select
          isSearchEnabled
          value={applicationId}
          options={(applications ?? []).map(({ id, name }) => ({ value: id, title: name }))}
          placeholder={t('user_details.impersonation.application_placeholder')}
          error={
            error?.body?.message ??
            (applications?.length === 0 && t('user_details.impersonation.no_application'))
          }
          onChange={(id) => {
            const application = applications?.find((application) => application.id === id);
            setApplicationId(id);
            setLaunchUrl((application && getDefaultLaunchUrl(application)) ?? '');
          }}
        />
      </FormField>
      {selected && (
        <FormField
          isRequired
          title="user_details.impersonation.launch_url"
          description="user_details.impersonation.launch_url_description"
        >
          <TextInput
            value={launchUrl}
            error={!isValid && t('user_details.impersonation.invalid_launch_url')}
            onChange={({ currentTarget: { value } }) => {
              setLaunchUrl(value);
            }}
          />
        </FormField>
      )}
    </ConfirmModal>
  );
}

export default ImpersonateUserModal;
