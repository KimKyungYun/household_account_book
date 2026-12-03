'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'react-toastify';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import FormField from '@/components/common/FormField';
import Modal from '@/components/common/Modal';
import MoneyInput from '@/components/common/MoneyInput';
import Select from '@/components/common/Select';
import TransactionForm, { useIsTransactionFormSaving } from '@/components/transaction/TransactionForm';
import { isApiError } from '@/interface/errorType';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { PATH } from '@/routes/paths';
import { getAssets } from '@/service/asset';
import { createClosing } from '@/service/closing';
import { formatDateLabel } from '@/utils/ts/formatDate';
import type { CreateClosingInput } from '@/service/closing/schema';
import styles from './ClosingActions.module.scss';

const EXPENSE_FORM_ID = 'closing-expense-form';

interface ClosingActionsProps {
  periodKey: string;
  left: number;
  /** 빠진 지출을 적을 날짜 — 기간 안의 날짜 */
  expenseDate: string;
}

/**
 * 정리하지 않은 기간의 처리 방법 세 가지.
 *  1. 남은 돈을 자산에 넣는다 — 금액은 남은 돈이 기본값이고 고칠 수 있다.
 *  2. 빠진 지출을 적는다 — 적으면 위 요약이 다시 계산되고, 그다음 1 이나 3 을 선택한다.
 *  3. 자산에 넣지 않고 넘긴다.
 */
export default function ClosingActions({ periodKey, left, expenseDate }: ClosingActionsProps) {
  const queryClient = useQueryClient();
  const [assetId, setAssetId] = useState('');
  // 손대기 전에는 남은 돈을 따른다. 빠진 지출을 적어 남은 돈이 줄면 기본값도 함께 줄어든다.
  const [draftAmount, setDraftAmount] = useState<number | null | undefined>(undefined);
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const isExpenseSaving = useIsTransactionFormSaving(EXPENSE_FORM_ID);

  const assets = useQuery({ queryKey: QUERY_KEY.ASSET.LIST(), queryFn: getAssets });
  const assetOptions = (assets.data?.assets ?? [])
    .filter((asset) => asset.isActive)
    .map((asset) => ({ value: asset.id, label: asset.name }));
  const selectedAssetId = assetId || assetOptions[0]?.value || '';
  const amount = draftAmount === undefined ? (left > 0 ? left : null) : draftAmount;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY.CLOSING.ALL });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY.STATS.ALL });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY.TRANSACTION.ALL });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY.ASSET.ALL });
  };

  const closing = useMutation({
    mutationFn: (input: CreateClosingInput) => createClosing(input),
    onSuccess: (_result, input) => {
      toast.success(input.status === 'SAVED' ? '자산에 넣었어요.' : '이번 기간은 넘겼어요.');
      refresh();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : '정리하지 못했어요.'),
  });

  const canSave = Boolean(selectedAssetId) && amount !== null && amount > 0;

  return (
    <>
      <Card
        title="자산에 넣기"
        icon="🐷"
      >
        {assets.isPending ? null : assetOptions.length === 0 ? (
          <div className={styles.closingactions__empty}>
            <p className={styles.closingactions__text}>등록한 자산이 없어요.</p>
            <Link href={PATH.ASSETS}>
              <Button
                size="sm"
                variant="secondary"
              >
                자산 등록
              </Button>
            </Link>
          </div>
        ) : (
          <form
            className={styles.closingactions__form}
            onSubmit={(event) => {
              event.preventDefault();
              if (!canSave || amount === null) return;
              closing.mutate({ status: 'SAVED', periodKey, assetId: selectedAssetId, amount });
            }}
          >
            <FormField label="넣을 자산">
              {({ id }) => (
                <Select
                  id={id}
                  options={assetOptions}
                  value={selectedAssetId}
                  onChange={(event) => setAssetId(event.target.value)}
                />
              )}
            </FormField>
            <FormField label="넣을 금액">
              {({ id, describedBy }) => (
                <MoneyInput
                  id={id}
                  value={amount}
                  onChange={setDraftAmount}
                  placeholder="금액을 입력하세요"
                  ariaDescribedBy={describedBy}
                />
              )}
            </FormField>
            <Button
              type="submit"
              disabled={!canSave}
              isLoading={closing.isPending && closing.variables?.status === 'SAVED'}
            >
              넣기
            </Button>
          </form>
        )}
      </Card>

      <div className={styles.closingactions__pair}>
        <Card
          title="빠진 지출 추가"
          icon="✍️"
          description="적지 않은 지출이 있으면 먼저 추가해 주세요"
        >
          <Button
            variant="secondary"
            onClick={() => setIsAddingExpense(true)}
          >
            지출 추가
          </Button>
        </Card>

        <Card
          title="이번엔 넘기기"
          icon="⏭️"
          description="자산에 넣지 않고 이 기간을 마감해요"
        >
          <Button
            variant="ghost"
            isLoading={closing.isPending && closing.variables?.status === 'SKIPPED'}
            onClick={() => closing.mutate({ status: 'SKIPPED', periodKey })}
          >
            넘기기
          </Button>
        </Card>
      </div>

      <Modal
        urlKey="closing-expense"
        isOpen={isAddingExpense}
        onClose={() => setIsAddingExpense(false)}
        title={`${formatDateLabel(expenseDate)} 지출 추가`}
        footer={
          <div className={styles.closingactions__modalactions}>
            <Button
              variant="secondary"
              onClick={() => setIsAddingExpense(false)}
            >
              닫기
            </Button>
            <Button
              type="submit"
              form={EXPENSE_FORM_ID}
              isLoading={isExpenseSaving}
            >
              등록
            </Button>
          </div>
        }
      >
        <TransactionForm
          mode="create"
          defaultDate={expenseDate}
          formId={EXPENSE_FORM_ID}
          onSuccess={() => {
            refresh();
            setIsAddingExpense(false);
          }}
        />
      </Modal>
    </>
  );
}
