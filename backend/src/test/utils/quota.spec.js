import { expect } from 'chai';
import { describe, it } from 'mocha';

import { applyQuota, normalizeQuota, stampQuota } from '@/utils/quota';

const GiB = 1024 ** 3;
const NOW = new Date(2026, 10, 20, 12, 0, 0);
const unix = (y, m, d, h = 0, min = 0, s = 0) =>
    Math.floor(new Date(y, m - 1, d, h, min, s).getTime() / 1000);
const fetched = (flow) => [{ flow, source: 'subscription' }];

describe('structured subscription quota', function () {
    it('lets filled values override subscription values and records both sources', function () {
        const { info, header, missing } = applyQuota(
            {
                plan: 'cycle',
                total: 500,
                reset: 'monthly',
                resetDay: 11,
                expiry: 'date',
            },
            fetched(
                'upload=1; download=2; total=3; expire=1800000000; plan_name=Basic',
            ),
            NOW,
        );

        expect(missing).to.equal(false);
        expect(info.total).to.equal(500 * GiB);
        expect(info.usage).to.deep.equal({ upload: 1, download: 2 });
        expect(info.expires).to.equal(1800000000);
        expect(info.remainingDays).to.equal(21);
        expect(info.resetAt).to.equal(unix(2026, 12, 11));
        expect(info.planName).to.equal('Basic');
        expect(info.quota).to.deep.equal({
            plan: 'cycle',
            totalSource: 'manual',
            usedSource: 'subscription',
            resetSource: 'manual',
            expireSource: 'subscription',
            usedAt: '',
            usedStale: false,
        });
        expect(header).to.contain(`total=${500 * GiB}`);
        expect(header).to.contain('reset_day=21');
    });

    it('works without any subscription data when every value is filled', function () {
        const { info, missing } = applyQuota(
            {
                plan: 'cycle',
                total: 100,
                used: 25,
                usedAt: '2026-11-15',
                reset: 'days',
                startDate: '2026-12-05',
                cycleDays: 30,
                expiry: 'date',
                expire: '2027-01-15',
            },
            [],
            NOW,
        );

        expect(missing).to.equal(false);
        expect(info.usage).to.deep.equal({ upload: 0, download: 25 * GiB });
        // 2026-12-05 is a future reset date, so the previous one was 2026-11-05.
        expect(info.resetAt).to.equal(unix(2026, 12, 5));
        expect(info.remainingDays).to.equal(15);
        expect(info.expires).to.equal(unix(2027, 1, 15, 23, 59, 59));
        expect(info.quota.usedSource).to.equal('manual');
        expect(info.quota.usedAt).to.equal('2026-11-15');
        expect(info.quota.usedStale).to.equal(false);
    });

    it('marks a filled used value stale once a reset happened after it was filled', function () {
        const quota = {
            plan: 'cycle',
            total: 100,
            used: 90,
            usedAt: '2026-11-10',
            reset: 'monthly',
            resetDay: 11,
            expiry: 'forever',
        };
        expect(applyQuota(quota, [], NOW).info.quota.usedStale).to.equal(true);
        expect(
            applyQuota({ ...quota, usedAt: '2026-11-11' }, [], NOW).info.quota
                .usedStale,
        ).to.equal(false);
    });

    it('drops reset and expiry for a traffic pack that never expires', function () {
        const { info, header } = applyQuota(
            { plan: 'pack', expiry: 'forever' },
            fetched(
                'upload=1; download=2; total=30; expire=1800000000; reset_day=3',
            ),
            NOW,
        );

        expect(info.total).to.equal(30);
        expect(info).to.not.have.property('expires');
        expect(info).to.not.have.property('remainingDays');
        expect(info).to.not.have.property('resetAt');
        expect(header).to.not.contain('expire=');
        expect(header).to.not.contain('reset_day=');
    });

    it('describes an unlimited plan without inventing totals or usage', function () {
        const { info, header, missing } = applyQuota(
            { plan: 'unlimited', expiry: 'date', expire: '2027-01-15' },
            [],
            NOW,
        );

        expect(missing).to.equal(false);
        // Every key is present so metric collectors never hit a missing field.
        expect(info.quota).to.deep.equal({
            plan: 'unlimited',
            totalSource: '',
            usedSource: '',
            resetSource: '',
            expireSource: 'manual',
            usedAt: '',
            usedStale: false,
        });
        expect(info).to.not.have.property('total');
        expect(info).to.not.have.property('usage');
        expect(header).to.equal(`expire=${unix(2027, 1, 15, 23, 59, 59)}`);
    });

    it('reports missing data when a blank value has nothing to fall back to', function () {
        expect(
            applyQuota(
                { plan: 'pack', total: 100, expiry: 'forever' },
                [],
                NOW,
            ).missing,
        ).to.equal(true);
    });

    it('prefers earlier fallbacks and keeps their source', function () {
        const { info } = applyQuota(
            { plan: 'cycle', expiry: 'date' },
            [
                { flow: 'total=50', source: 'manual' },
                {
                    flow: 'upload=0; download=5; total=60; reset_day=4',
                    source: 'subscription',
                },
            ],
            NOW,
        );

        expect(info.total).to.equal(50);
        expect(info.quota.totalSource).to.equal('manual');
        expect(info.quota.resetSource).to.equal('subscription');
        expect(info.resetAt).to.equal(unix(2026, 11, 24));
    });

    it('rejects malformed values and ignores unknown fields', function () {
        for (const bad of [
            { plan: 'weekly' },
            { plan: 'pack', total: -1 },
            { plan: 'pack', used: 'many' },
            { plan: 'cycle', resetDay: 32 },
            { plan: 'cycle', cycleDays: 0 },
            { plan: 'cycle', startDate: '2026-02-30' },
            { plan: 'pack', expiry: 'date', expire: 'tomorrow' },
        ]) {
            expect(
                () => normalizeQuota(bad),
                JSON.stringify(bad),
            ).to.throw();
        }
        expect(
            normalizeQuota({
                plan: 'pack',
                total: '12.5',
                used: '',
                note: 'x',
            }),
        ).to.deep.equal({ plan: 'pack', total: 12.5 });
    });

    it('stamps the date when the filled used value changes', function () {
        const first = stampQuota({ plan: 'pack', used: 1 }, undefined, NOW);
        expect(first.usedAt).to.equal('2026-11-20');

        const later = new Date(2026, 11, 1);
        expect(stampQuota(first, first, later).usedAt).to.equal('2026-11-20');
        expect(
            stampQuota({ ...first, used: 2 }, first, later).usedAt,
        ).to.equal('2026-12-01');
        // The client omits usedAt when the user re-enters the same number.
        expect(
            stampQuota({ plan: 'pack', used: 1 }, first, later).usedAt,
        ).to.equal('2026-12-01');
        expect(
            stampQuota({ plan: 'pack', usedAt: '2020-01-01' }, first, later),
        ).to.not.have.property('usedAt');
    });
});
