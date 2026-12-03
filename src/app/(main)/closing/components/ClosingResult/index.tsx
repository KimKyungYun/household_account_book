'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useState } from 'react';
import { toast } from 'react-toastify';
import Amount from '@/components/common/Amount';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { isApiError } from '@/interface/errorType';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { deleteClosing } from '@/service/closing';
import type { ClosingResultDto } from '@/service/closing/type';
import styles from './ClosingResult.module.scss';

interface ClosingResultProps {
  periodKey: string;
  result: ClosingResultDto;
}

/** 정리한 기간의 결과와 되돌리기. 되돌리면 자산에 넣은 '옮긴 돈' 거래도 함께 지운다. */
export default function ClosingResult({ periodKey, result }: ClosingResultProps) {
  const queryClient = useQueryClient();
  const [isUndoing, setIsUndoing] = useState(false);
  const isSaved = result.status === 'SAVED';

  const undo = useMutation({
    mutationFn: () => deleteClosing(periodKey),
    onSuccess: () => {
      toast.success('정리를 되돌렸어요.');
      setIsUndoing(false);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY.CLOSING.ALL });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY.STATS.ALL });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY.TRANSACTION.ALL });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY.ASSET.ALL });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : '되돌리지 못했어요.'),
  });

  return (
    <>
      <Card
        title="정리 완료"
        icon="✅"
        description={`${dayjs(result.closedAt).format('M월 D일')} 정리`}
        action={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsUndoing(true)}
          >
            되돌리기
          </Button>
        }
      >
        <p className={styles.closingresult}>
          {isSaved ? (
            <>
              {result.assetName ?? '자산'}에{' '}
              <Amount
                value={result.savedAmount ?? 0}
                tone="income"
                size="medium"
              />{' '}
              넣었어요.
            </>
          ) : (
            '자산에 넣지 않고 넘겼어요.'
          )}
        </p>
      </Card>

      <ConfirmDialog
        urlKey="closing-undo"
        isOpen={isUndoing}
        onClose={() => setIsUndoing(false)}
        onConfirm={() => undo.mutate()}
        title="정리 되돌리기"
        description={isSaved ? '자산에 넣은 옮긴 돈 거래도 함께 삭제돼요.' : undefined}
        confirmLabel="되돌리기"
        isDestructive={isSaved}
        isLoading={undo.isPending}
      />
    </>
  );
}
