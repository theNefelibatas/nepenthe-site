---
title: '多项式乘法 —— FFT（快速傅里叶变换）'
description: '从两个二次多项式相乘开始，看看单位根怎样把求值问题的规模减半。'
pubDate: '2026-03-09'
updatedDate: '2026-12-29'
category: Tech
topic: Algo
tags: [FFT, Math]
draft: false
---

大整数乘法、信号与图像卷积等问题本质上都可以归结为多项式乘法。两个 $n$ 项多项式直接相乘的时间复杂度是 $O(n^2)$，规模一大会很快成为瓶颈，而 FFT 可以把它降到 $O(n\log n)$。

## 多项式

$$
\begin{aligned}
a(x) &= a_0 + a_1x + \cdots + a_{n-1}x^{n-1} \\
     &= \sum_{i=0}^{n-1} a_i x^i \\[0.6em]
b(x) &= b_0 + b_1x + \cdots + b_{n-1}x^{n-1} \\
     &= \sum_{i=0}^{n-1} b_i x^i
\end{aligned}
$$

次数不超过 $n-1$ 的多项式，可以由 $n$ 个横坐标互不相同的点唯一确定（多取几个该多项式上的点不会改变结果，只是冗余约束）。

比如，一次函数可以由两个点唯一确定，二次函数可以由三个点唯一确定。

## 多项式乘法

多项式相乘有两种方法，分别是系数乘法和点值乘法。

### 系数相乘

$$
\begin{aligned}
c(x) &= a(x)b(x) = \sum_{k=0}^{2n-2} c_k x^k \\
c_k &= \sum_{i+j=k} a_i b_j
\end{aligned}
$$

其中超出 $0 \le i, j < n$ 范围的系数视为 $0$。

### 点值相乘

除此之外，根据“点确定多项式”这一性质，可以得到另一种乘法，即点值相乘。

乘积的最高次数不超过 $2n-2$，至少需要 $2n-1$ 个点来唯一确定，因此在两个多项式上分别求 $2n-1$ 个点的值。

取 $[x_0,x_1,x_2,\ldots,x_{2n-2}]$ 分别代入两个多项式。记这两次求值共用的矩阵为 $V$，系数不足 $2n-1$ 项的部分补零。

$$
V =
\begin{bmatrix}
1 & x_0 & x_0^2 & \cdots & x_0^{2n-2} \\
1 & x_1 & x_1^2 & \cdots & x_1^{2n-2} \\
1 & x_2 & x_2^2 & \cdots & x_2^{2n-2} \\
\vdots & \vdots & \vdots & \ddots & \vdots \\
1 & x_{2n-2} & x_{2n-2}^2 & \cdots & x_{2n-2}^{2n-2}
\end{bmatrix}
$$

$$
\begin{bmatrix}
a(x_0) \\ a(x_1) \\ a(x_2) \\ \vdots \\ a(x_{2n-2})
\end{bmatrix}
= V
\begin{bmatrix}
a_0 \\ a_1 \\ a_2 \\ \vdots \\ a_{2n-2}
\end{bmatrix}
$$

$$
\begin{bmatrix}
b(x_0) \\ b(x_1) \\ b(x_2) \\ \vdots \\ b(x_{2n-2})
\end{bmatrix}
= V
\begin{bmatrix}
b_0 \\ b_1 \\ b_2 \\ \vdots \\ b_{2n-2}
\end{bmatrix}
$$

将得到的两组点值对应相乘，得到 $c(x)$ 的点值。

$$
c(x_i) = a(x_i)b(x_i), \qquad i = 0,1,\ldots,2n-2
$$

### 根据点值求系数

然后求解线性方程组，反推出 $c(x)$ 的系数 $[c_0,c_1,c_2,\ldots,c_{2n-2}]$。

$$
\begin{aligned}
a(x_0)b(x_0) &= c_0 + c_1x_0 + c_2x_0^2 + \cdots + c_{2n-2}x_0^{2n-2} \\
a(x_1)b(x_1) &= c_0 + c_1x_1 + c_2x_1^2 + \cdots + c_{2n-2}x_1^{2n-2} \\
a(x_2)b(x_2) &= c_0 + c_1x_2 + c_2x_2^2 + \cdots + c_{2n-2}x_2^{2n-2} \\
             &\ \vdots \\
a(x_{2n-2})b(x_{2n-2}) &= c_0 + c_1x_{2n-2} + c_2x_{2n-2}^2 \\
                       &\quad + \cdots + c_{2n-2}x_{2n-2}^{2n-2}
\end{aligned}
$$

用矩阵表示，仍然是前面的 $V$。

$$
\begin{bmatrix}
a(x_0)b(x_0) \\
a(x_1)b(x_1) \\
a(x_2)b(x_2) \\
\vdots \\
a(x_{2n-2})b(x_{2n-2})
\end{bmatrix}
= V
\begin{bmatrix}
c_0 \\ c_1 \\ c_2 \\ \vdots \\ c_{2n-2}
\end{bmatrix}
$$

两边左乘 $V^{-1}$，得到系数。

$$
\begin{bmatrix}
c_0 \\ c_1 \\ c_2 \\ \vdots \\ c_{2n-2}
\end{bmatrix}
= V^{-1}
\begin{bmatrix}
a(x_0)b(x_0) \\
a(x_1)b(x_1) \\
a(x_2)b(x_2) \\
\vdots \\
a(x_{2n-2})b(x_{2n-2})
\end{bmatrix}
$$

### 示例：两个二次多项式相乘

$$
\begin{aligned}
a(x) &= 1 + 2x + x^2 \\
b(x) &= 1 - 2x + x^2
\end{aligned}
$$

此时它们的乘积最高次数为 4，我们分别取 5 个点。

$$
\begin{aligned}
a(x) &\colon (-2,1),\,(-1,0),\,(0,1),\,(1,4),\,(2,9) \\
b(x) &\colon (-2,9),\,(-1,4),\,(0,1),\,(1,0),\,(2,1)
\end{aligned}
$$

直接相乘纵坐标得到

$$
(-2,9),\,(-1,0),\,(0,1),\,(1,0),\,(2,9)
$$

把这 5 个点代回上面的方程组（或直接插值），就能唯一确定乘积为 $1-2x^2+x^4$。

### 时间复杂度

系数相乘的复杂度是 $O(n^2)$；点值相乘本身只需要 $O(n)$。

但如果任选点来计算，直接代入求点值是 $O(n^2)$，反过来用插值求系数是 $O(n^2)$（直接对矩阵 $V$ 求解线性方程组甚至是 $O(n^3)$），整体并没有变快。FFT 的作用，就是通过选出一组特殊对称的点，把这两个转换过程都降到 $O(n\log n)$。

## 快速傅里叶变换（FFT）

从这里开始，$n$ 表示变换长度。假设两个多项式的系数数组长度分别为 $r$ 和 $s$，乘积的最高次数就不超过 $r+s-2$。从 $1$ 开始不断翻倍，直到 $n \ge r+s-1$，再给两个数组的末尾补零，使它们的长度都达到 $n$。

比如前面的两个二次多项式相乘，乘积有 $5$ 个系数位置，即使其中两个系数恰好为零，也要给它们留出位置。因此这里取 $n=8$。为什么要选 $2$ 的幂？从奇偶分解就能看出来。

### 奇偶分解

首先注意到，对于多项式代入求值，如果它是奇函数或偶函数，当我们选择互为相反数的点时，求值的计算量就能减小一半。

比如，对于偶函数 $x^2$，需要计算八个点，我们选择 $[-4,-3,-2,-1,1,2,3,4]$，只需要代入大于 0 的四个点进行求值即可。奇函数同理。

对于不具备奇偶性的多项式，可以把它按奇偶次项拆成偶函数与奇函数之和：

$$
\begin{aligned}
P(x) &= p_0 + p_1x + \cdots + p_{n-1}x^{n-1} \\
     &= P_e(x^2) + xP_o(x^2)
\end{aligned}
$$

把偶数次项和奇数次项的系数分别抽出来，就得到两个次数更低的多项式

$$
\begin{aligned}
P_e(t) &= p_0 + p_2t + p_4t^2 + \cdots \\
P_o(t) &= p_1 + p_3t + p_5t^2 + \cdots
\end{aligned}
$$

令 $t=x^2$，再把第二个多项式乘以 $x$，就恢复了原来的偶数次项和奇数次项。

如果我们选择的 $n$ 个点成对互为相反数，记为 $[\pm x_1,\pm x_2,\ldots,\pm x_{n/2}]$，那么对每一对 $(x_i, -x_i)$ 都有 $(-x_i)^2 = x_i^2$：

$$
\begin{aligned}
P(x_i)  &= P_e(x_i^2) + x_i P_o(x_i^2) \\
P(-x_i) &= P_e(x_i^2) - x_i P_o(x_i^2)
\end{aligned}
$$

也就是说，只要算出 $P_e$ 和 $P_o$ 在 $[x_1^2,x_2^2,\ldots,x_{n/2}^2]$ 这 $n/2$ 个点上的值，就能同时拼出 $P$ 在全部 $n$ 个点上的值。

接着把 $P_e$ 和 $P_o$ 当作新的多项式，递归重复上面的步骤，最终需要代入计算的点可以缩减到一个，这个点选为 $1$。

### 递归时如何选点

要让这个递归一路进行下去，有两点需要注意：

1. 每一层递归需要计算的点会减半，因此最开始的点数应该是 $2$ 的幂。
2. 只有点成对互为相反数时，代入计算量才可以减半。为了让每一层平方后剩下的点依然成对互为相反数，最开始的 $[\pm x_1,\pm x_2,\ldots,\pm x_{n/2}]$ 必须引入复数。

比如多项式 $P(x)=x^3+x^2-x-1$，最高次数为 3，选择 4 个点。

迭代过程为

$$
[x_1,-x_1,x_2,-x_2] \to [x_1^2,x_2^2] \to [x_1^4]
$$

要让第二层的两个点也互为相反数，需要满足 $x_2^2 = -x_1^2$，平方后自然合并成同一个点 $x_1^4$。最后一个点选为 $1$，即 $x_1^4=1$，可以解得最开始应该选择 $[1,-1,i,-i]$。

再比如多项式 $P(x)=x^5-x^3+x^2-x-1$，最高次数为 5，至少需要 6 个点，因此向上取 2 的幂选 8 个点。

迭代过程为

$$
\begin{aligned}
&[x_1,-x_1,x_2,-x_2,x_3,-x_3,x_4,-x_4] \\
&\quad \to [1,-1,i,-i] \to [1,-1] \to [1]
\end{aligned}
$$

### 单位根

对于多项式

$$
P(x) = p_0 + p_1x + \cdots + p_{d-1}x^{d-1}
$$

取 $n \ge d$ 个点，其中 $n=2^m,\,m\in\mathbb{Z}_{\ge 0}$。

这 $n$ 个点的选择是固定的，即 $z^n=1$ 的复数根（$n$ 次单位根）。

根据欧拉公式 $e^{i\theta}=\cos\theta + i\sin\theta$，取 $\theta=2k\pi$，有 $e^{i2k\pi}=1$。

把复数 $z$ 写成极坐标形式，$r$ 为模长，$\theta$ 为辐角：

$$
\begin{aligned}
z &= r(\cos\theta+i\sin\theta) \\
  &= re^{i\theta}
\end{aligned}
$$

求解 $z^n=1$ 等价于求解 $r^ne^{in\theta}=e^{i2k\pi}$。

极坐标模长部分 $r^n=1$，得到 $r=1$；角度部分 $n\theta=2k\pi$，得到 $\theta=\frac{2k\pi}{n}$。

于是得到 $z^n=1$ 的解：

$$
\begin{aligned}
z_k &= \cos\frac{2k\pi}{n} + i\sin\frac{2k\pi}{n} \\
    &= e^{\frac{2\pi ki}{n}}
\end{aligned}
$$

由于只需要 $n$ 个不同的解，取 $k=0,1,2,\ldots,n-1$ 即可。这 $n$ 个点将复平面的单位圆等分成 $n$ 份。

![单位圆上互为相反数的橙色点平方后重合，8 个单位根经过两次平方得到 4 个、2 个不同的点](../../assets/post/2026/fft/fft-roots.svg)

### 递归求值

记 $\omega=e^{\frac{2\pi i}{n}}$，选择在 $[\omega^0,\omega^1,\omega^2,\ldots,\omega^{n-1}]$ 这 $n$ 个点上求值。

取 $j\in \{0,1,2,\ldots,n/2-1\}$，代入前面的奇偶分解式，有

$$
\begin{aligned}
P(\omega^j)  &= P_e(\omega^{2j}) + \omega^j P_o(\omega^{2j}) \\
P(-\omega^j) &= P_e(\omega^{2j}) - \omega^j P_o(\omega^{2j})
\end{aligned}
$$

由于 $-\omega^j = \omega^{j+n/2}$，最终化简为

$$
\begin{aligned}
P(\omega^j)       &= P_e(\omega^{2j}) + \omega^j P_o(\omega^{2j}) \\
P(\omega^{j+n/2}) &= P_e(\omega^{2j}) - \omega^j P_o(\omega^{2j})
\end{aligned}
$$

其中 $P_e$ 的系数为 $[p_0,p_2,\ldots,p_{n-2}]$，$P_o$ 的系数为 $[p_1,p_3,\ldots,p_{n-1}]$，而 $\omega^{2j}$ 正好是规模减半后的 $n/2$ 次单位根。

求值过程用矩阵表示，记求值矩阵为 $W$：

$$
W =
\begin{bmatrix}
1 & 1 & 1 & \cdots & 1 \\
1 & \omega^1 & \omega^2 & \cdots & \omega^{n-1} \\
1 & \omega^2 & \omega^4 & \cdots & \omega^{2(n-1)} \\
\vdots & \vdots & \vdots & \ddots & \vdots \\
1 & \omega^{n-1} & \omega^{2(n-1)} & \cdots & \omega^{(n-1)(n-1)}
\end{bmatrix}
$$

$$
\begin{bmatrix}
P(\omega^0) \\ P(\omega^1) \\ P(\omega^2) \\ \vdots \\ P(\omega^{n-1})
\end{bmatrix}
= W
\begin{bmatrix}
p_0 \\ p_1 \\ p_2 \\ \vdots \\ p_{n-1}
\end{bmatrix}
$$

FFT 就是选择 $[\omega^0,\omega^1,\omega^2,\ldots,\omega^{n-1}]$ 这 $n$ 个点，用分治递归处理代入求值。每一层把长度为 $n$ 的问题拆成两个长度为 $n/2$ 的子问题，再花 $O(n)$ 合并，满足递推式 $T(n) = 2T(n/2) + O(n)$，总时间复杂度为 $O(n\log n)$。

### FFT 的 C++ 实现

```cpp
#include <cmath>
#include <complex>
#include <vector>

constexpr double PI = 3.14159265358979323846;
using cd = std::complex<double>;

void fft(std::vector<cd>& p) {
    int n = p.size();   // n 为 2 的幂
    if (n <= 1) {
        return;
    }

    std::vector<cd> pe(n / 2), po(n / 2);
    for (int i = 0; 2 * i < n; i++) {
        // 根据奇偶性拆分
        pe[i] = p[2 * i];
        po[i] = p[2 * i + 1];
    }

    // 递归求值
    fft(pe);
    fft(po);

    const double angle = 2 * PI / n;
    const cd w(std::cos(angle), std::sin(angle));  // omega 的一次方
    cd wk(1);
    for (int i = 0; 2 * i < n; i++) {
        p[i] = pe[i] + wk * po[i];
        p[i + n / 2] = pe[i] - wk * po[i];
        wk *= w;
    }
}
```

## 逆变换（IFFT）

目前为止，讨论清楚了 FFT 如何选点、代入求值，接下来看如何根据点值反求系数。

对于 $c(x) = a(x)b(x)$，沿用前面选好的变换长度 $n$ 和同一组单位根。用矩阵 $W$ 表示求值过程：

$$
\begin{bmatrix}
a(\omega^0)b(\omega^0) \\
a(\omega^1)b(\omega^1) \\
a(\omega^2)b(\omega^2) \\
\vdots \\
a(\omega^{n-1})b(\omega^{n-1})
\end{bmatrix}
= W
\begin{bmatrix}
c_0 \\ c_1 \\ c_2 \\ \vdots \\ c_{n-1}
\end{bmatrix}
$$

两边左乘 $W^{-1}$，得到系数：

$$
\begin{bmatrix}
c_0 \\ c_1 \\ c_2 \\ \vdots \\ c_{n-1}
\end{bmatrix}
= W^{-1}
\begin{bmatrix}
a(\omega^0)b(\omega^0) \\
a(\omega^1)b(\omega^1) \\
a(\omega^2)b(\omega^2) \\
\vdots \\
a(\omega^{n-1})b(\omega^{n-1})
\end{bmatrix}
$$

将 $W^{-1}$ 展开：

$$
W^{-1} = \frac{1}{n}
\begin{bmatrix}
1 & 1 & 1 & \cdots & 1 \\
1 & \omega^{-1} & \omega^{-2} & \cdots & \omega^{-(n-1)} \\
1 & \omega^{-2} & \omega^{-4} & \cdots & \omega^{-2(n-1)} \\
\vdots & \vdots & \vdots & \ddots & \vdots \\
1 & \omega^{-(n-1)} & \omega^{-2(n-1)} & \cdots & \omega^{-(n-1)(n-1)}
\end{bmatrix}
$$

可以顺手验证 $W \cdot W^{-1} = I$。乘积的第 $(j, k)$ 项为

$$
\frac{1}{n}\sum_{m=0}^{n-1} \omega^{(j-k)m}
$$

当 $j = k$ 时，每一项都是 $1$，求和除以 $n$ 恰好为 $1$；当 $j \ne k$ 时，由等比数列求和得 $\frac{1 - \omega^{(j-k)n}}{n(1 - \omega^{j-k})} = 0$（几何上也对应单位圆上对称分布的向量之和抵消为零）。

通过矩阵可以看到，求系数和求值的结构完全一致，只是把 $\omega$ 换成 $\omega^{-1}$，最后结果再除以 $n$。

### IFFT 与多项式乘法实现

因为正逆变换只差一个符号和缩放因子，可以把 `fft` 与 `ifft` 合并成一个函数。下面这段代码替换前面的单向版本，用它来计算整数系数多项式的乘积。

```cpp
#include <cmath>
#include <complex>
#include <vector>

constexpr double PI = 3.14159265358979323846;
using cd = std::complex<double>;

void fft(std::vector<cd>& p, bool invert = false) {
    int n = p.size();   // n 为 2 的幂
    if (n <= 1) {
        return;
    }

    std::vector<cd> pe(n / 2), po(n / 2);
    for (int i = 0; 2 * i < n; i++) {
        pe[i] = p[2 * i];
        po[i] = p[2 * i + 1];
    }

    fft(pe, invert);
    fft(po, invert);

    const double angle = 2 * PI / n * (invert ? -1 : 1);
    const cd w(std::cos(angle), std::sin(angle));
    cd wk(1);
    for (int i = 0; 2 * i < n; i++) {
        p[i] = pe[i] + wk * po[i];
        p[i + n / 2] = pe[i] - wk * po[i];
        if (invert) {
            // 每层除以 2，共 log2(n) 层，等效于整体除以 n
            p[i] /= 2;
            p[i + n / 2] /= 2;
        }
        wk *= w;
    }
}

std::vector<long long> multiply(const std::vector<int>& a, const std::vector<int>& b) {
    if (a.empty() || b.empty()) {
        return {};
    }

    std::vector<cd> fa(a.begin(), a.end()), fb(b.begin(), b.end());
    int resultSize = static_cast<int>(a.size() + b.size() - 1);
    int n = 1;
    while (n < resultSize) {
        n <<= 1;
    }
    fa.resize(n);
    fb.resize(n);

    fft(fa, false);
    fft(fb, false);
    for (int i = 0; i < n; i++) {
        fa[i] *= fb[i];
    }
    fft(fa, true);

    std::vector<long long> result(resultSize);
    for (int i = 0; i < resultSize; i++) {
        result[i] = std::llround(fa[i].real());
    }
    return result;
}
```

用前面的例子，`multiply({1, 2, 1}, {1, -2, 1})` 会返回 `{1, 0, -2, 0, 1}`。变换时补到了 $8$ 个点，最后只取前 $5$ 个系数。

这里假设变换长度能用 `int` 表示。只要每个系数的实部与真实值的误差小于 $0.5$，且真实值在 `long long` 的范围内，`std::llround` 就能还原出正确的整数。

即使只乘两个常数也可能丢失精度。比如 `100000001` 的平方是 `10000000200000001`，用常见的 64 位 `double` 计算却得到 `10000000200000000`，再取整也补不回这一位。若只需要模某个合适素数的卷积结果，可以用 **NTT（快速数论变换）** 避免浮点误差。

上面的递归写法便于对照推导过程，但每层都会分配新的 `std::vector`，常数偏大。实际工程或算法竞赛中通常会改用**位逆序置换（bit-reversal）+ 原地迭代的蝴蝶操作**。

## 参考视频

- [快速傅里叶变换(FFT)——有史以来最巧妙的算法？](https://www.bilibili.com/video/BV1za411F76U)
- [G41 快速傅里叶变换 FFT算法 多项式乘法](https://www.bilibili.com/video/BV1Le4y1V78D)
