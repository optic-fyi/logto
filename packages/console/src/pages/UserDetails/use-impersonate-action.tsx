import type { User } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

import ExternalLinkIcon from '@/assets/icons/external-link.svg?react';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import ImpersonateUserModal from './components/ImpersonateUserModal';

/**
 * Provides the header button and the modal for signing in as a user from the user details page.
 *
 * The button is `undefined` for read-only admins and suspended users. The modal is `undefined`
 * while closed or before the user is loaded, and closes when the page path changes.
 */
const useImpersonateAction = (user?: Pick<User, 'id' | 'isSuspended'>) => {
  const { pathname } = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();

  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  const impersonateButton = conditional(
    !isReadOnly &&
      user &&
      !user.isSuspended && {
        title: 'user_details.impersonation.button' as const,
        icon: <ExternalLinkIcon />,
        onClick: () => {
          setIsOpen(true);
        },
      }
  );

  const impersonateModal = conditional(
    user && isOpen && (
      <ImpersonateUserModal
        userId={user.id}
        onClose={() => {
          setIsOpen(false);
        }}
      />
    )
  );

  return { impersonateButton, impersonateModal };
};

export default useImpersonateAction;
