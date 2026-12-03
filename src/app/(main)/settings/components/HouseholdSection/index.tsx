'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'react-toastify';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import SegmentedControl from '@/components/common/SegmentedControl';
import Select from '@/components/common/Select';
import { SkeletonRows } from '@/components/common/Skeleton';
import { useMe } from '@/hooks/useMe';
import { isApiError } from '@/interface/errorType';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { rotateInviteCode, updateHousehold } from '@/service/household';
import { HOUSEHOLD_KIND_RULES, HOUSEHOLD_KINDS } from '@/service/household/kind';
import { DEFAULT_START_DAY, MAX_START_DAY, MIN_START_DAY } from '@/utils/ts/period';
import type { HouseholdKind } from '@/generated/prisma/enums';
import styles from './HouseholdSection.module.scss';

const KIND_OPTIONS = HOUSEHOLD_KINDS.map((kind) => ({ value: kind, label: HOUSEHOLD_KIND_RULES[kind].label }));

const START_DAY_OPTIONS = Array.from({ length: MAX_START_DAY - MIN_START_DAY + 1 }, (_, index) => {
  const day = MIN_START_DAY + index;
  const suffix = day === DEFAULT_START_DAY ? ' (달력 월)' : day >= 29 ? ' (짧은 달은 말일)' : '';

  return { value: String(day), label: `${day}일${suffix}` };
});

export default function HouseholdSection() {
  const me = useMe();
  const queryClient = useQueryClient();
  const [isRotating, setIsRotating] = useState(false);

  const rotation = useMutation({
    mutationFn: rotateInviteCode,
    onSuccess: () => {
      toast.success('새 초대 코드를 만들었어요.');
      setIsRotating(false);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY.ME.ALL });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : '발급하지 못했어요.'),
  });

  // 유형은 고르는 즉시 바꾼다. 인원이 새 정원보다 많으면 서버가 이유와 함께 거절한다.
  const kindChange = useMutation({
    mutationFn: (kind: HouseholdKind) => updateHousehold({ kind }),
    onSuccess: (_result, kind) => {
      toast.success(`${HOUSEHOLD_KIND_RULES[kind].label} 장부로 바꿨어요.`);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY.ME.ALL });
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : '바꾸지 못했어요.'),
  });

  // 월급일을 바꾸면 모든 기간 합계가 달라진다. 화면마다 골라 무효화하지 않고 전부 다시 불러온다.
  const startDayChange = useMutation({
    mutationFn: (fiscalStartDay: number) => updateHousehold({ fiscalStartDay }),
    onSuccess: (_result, fiscalStartDay) => {
      toast.success(
        fiscalStartDay === DEFAULT_START_DAY ? '달력 월 기준으로 바꿨어요.' : `매달 ${fiscalStartDay}일부터 한 달로 계산해요.`,
      );
      void queryClient.invalidateQueries();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : '바꾸지 못했어요.'),
  });

  if (me.isPending) {
    return (
      <Card
        title="우리 집"
        description="장부 이름과 함께 쓰는 사람이에요"
      >
        <SkeletonRows
          count={3}
          isPadded={false}
        />
      </Card>
    );
  }

  const inviteCode = me.data?.household?.inviteCode ?? '';
  const kind = me.data?.household?.kind ?? 'COUPLE';
  const startDay = me.data?.household?.fiscalStartDay ?? DEFAULT_START_DAY;
  const rule = HOUSEHOLD_KIND_RULES[kind];
  const memberCount = me.data?.members.length ?? 0;
  // 자리가 남아 있을 때만 초대 코드를 보여 준다. 개인 장부는 정원이 1명이라 늘 숨는다.
  const canInvite = memberCount < rule.capacity;

  return (
    <>
      <Card
        title="우리 집"
        description={rule.capacity > 1 ? `${rule.label} 장부 · 최대 ${rule.capacity}명까지 함께 쓸 수 있어요` : '혼자 쓰는 장부예요'}
      >
        <dl className={styles.householdsection}>
          <div className={styles.householdsection__row}>
            <dt>이름</dt>
            <dd>{me.data?.household?.name ?? '-'}</dd>
          </div>
          <div className={styles.householdsection__row}>
            <dt>유형</dt>
            <dd>
              <SegmentedControl
                name="household-kind"
                options={KIND_OPTIONS}
                value={kind}
                onChange={(value) => value !== kind && kindChange.mutate(value as HouseholdKind)}
                ariaLabel="장부 유형"
                isFullWidth={false}
              />
            </dd>
          </div>
          <div className={styles.householdsection__row}>
            <dt>월급일</dt>
            <dd>
              <Select
                options={START_DAY_OPTIONS}
                value={String(startDay)}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (next !== startDay) startDayChange.mutate(next);
                }}
                disabled={startDayChange.isPending}
                aria-label="월급일"
              />
            </dd>
          </div>
          <div className={styles.householdsection__row}>
            <dt>사람</dt>
            <dd>{me.data?.members.map((member) => member.displayName).join(', ') || '-'}</dd>
          </div>
          <div className={styles.householdsection__row}>
            <dt>이메일</dt>
            <dd>{me.data?.user.email ?? '-'}</dd>
          </div>
        </dl>

        {canInvite && (
          <div className={styles.householdsection__invite}>
            <p className={styles.householdsection__invitelead}>
              함께 쓸 사람이 가입한 뒤 &lsquo;초대 코드로 합류&rsquo;에 붙여넣으면 같은 장부를 함께 써요.
              ({memberCount}/{rule.capacity}명)
            </p>
            <code className={styles.householdsection__code}>{inviteCode}</code>
            <div className={styles.householdsection__inviteactions}>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard.writeText(inviteCode).then(
                    () => toast.success('초대 코드를 복사했어요.'),
                    () => toast.error('복사하지 못했어요. 코드를 직접 선택해 주세요.'),
                  );
                }}
              >
                복사
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsRotating(true)}
              >
                새로 발급
              </Button>
            </div>
          </div>
        )}
      </Card>

      <ConfirmDialog
        urlKey="invite-rotate"
        isOpen={isRotating}
        onClose={() => setIsRotating(false)}
        onConfirm={() => rotation.mutate()}
        title="초대 코드 재발급"
        description="이전 코드는 더 이상 쓸 수 없어요."
        confirmLabel="새로 발급"
        isLoading={rotation.isPending}
      />
    </>
  );
}
