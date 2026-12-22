"""Fixed-weight ridge regression for the final shift, evaluated by date."""
from statistics import mean, pstdev
from sources import ROOT

CUTOFF = '2022-08-01'


def fit(train, penalty=5.0):
    # Standardize predictors using training data only. Intercept is unpenalized.
    columns = list(zip(*[(a, b, prior) for _, _, a, b, _, prior in train]))
    centers = [mean(x) for x in columns]
    scales = [pstdev(x) or 1 for x in columns]
    xs = [[(v-m)/s for v in col] for col, m, s in zip(columns, centers, scales)]
    target = [r[4] for r in train]
    intercept = mean(target)
    residual = [y-intercept for y in target]
    weights = [0.] * len(xs)
    # Coordinate descent minimizes squared error + penalty * sum(weight^2).
    for _ in range(3000):
        change = 0
        for j, x in enumerate(xs):
            delta = (sum(a*b for a, b in zip(x, residual)) - penalty*weights[j]) / (
                sum(a*a for a in x) + penalty)
            weights[j] += delta
            residual = [r-delta*a for r, a in zip(residual, x)]
            change = max(change, abs(delta))
        if change < 1e-8:
            break
    else:
        raise RuntimeError('Ridge solver failed to converge')

    def estimate(a, b, prior):
        z = [(v-m)/s for v, m, s in zip((a, b, prior), centers, scales)]
        return max(0, intercept + sum(w*v for w, v in zip(weights, z)))

    return estimate


def backtest(db):
    rows = db.execute((ROOT / 'sql/features.sql').read_text()).fetchall()
    train = [r for r in rows if r[0] < CUTOFF]
    model = fit(train)
    test = []
    for day, brand, a, b, actual, prior in rows:
        if day >= CUTOFF:
            test.append(dict(day=day, brand=brand, a=a, b=b, actual=actual,
                             prior=round(prior, 3), prediction=round(model(a, b, prior), 2)))
    return {'train': len(train), 'test': test}
