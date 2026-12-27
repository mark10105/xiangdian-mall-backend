# 饷店电商系统 接口自动化测试脚本（实验八验证用）
# 运行：pwsh -File api-test.ps1
$ErrorActionPreference = 'Continue'
$base = 'http://127.0.0.1:8080'
$logFile = Join-Path $PSScriptRoot 'api-test-result.log'
if (Test-Path $logFile) { Remove-Item $logFile -Force }
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Write-Log([string]$text) {
    [System.IO.File]::AppendAllText($logFile, $text + "`r`n", $utf8)
}

function Invoke-Api {
    param([string]$Method, [string]$Path, $Body)
    $url = $base + $Path
    Write-Log "===== $Method $url"
    if ($Body) { Write-Log ("BODY: " + ($Body | ConvertTo-Json -Depth 6 -Compress)) }
    try {
        $params = @{ Uri = $url; Method = $Method; TimeoutSec = 15; UseBasicParsing = $true }
        if ($Body) {
            $params.Body = [System.Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Depth 6))
            $params.ContentType = 'application/json; charset=utf-8'
        }
        $resp = Invoke-WebRequest @params
        $content = [System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
        Write-Log "STATUS: $($resp.StatusCode)"
        Write-Log "RESPONSE: $content"
        return ($content | ConvertFrom-Json)
    } catch {
        $msg = $_.ErrorDetails.Message
        Write-Log "STATUS: ERROR $($_.Exception.Message)"
        if ($msg) { Write-Log "RESPONSE: $msg" }
        return $null
    } finally {
        Write-Log ""
    }
}

# ---------- 1. 商品模块 ----------
$null = Invoke-Api GET '/api/products?pageNum=1&pageSize=3&status=1'
$null = Invoke-Api GET '/api/products/hot?limit=3'
$null = Invoke-Api GET '/api/products/1'

$newProduct = Invoke-Api POST '/api/products' @{
    shopId = 1; category = '数码配件'; productName = '65W 氮化镓充电器'
    price = 159.00; stock = 30; sales = 0; description = '双口快充，支持 PD/QC'; status = 1
}
$productId = $newProduct.data.id
$null = Invoke-Api PUT "/api/products/$productId/status?status=0"
$null = Invoke-Api PUT "/api/products/$productId/status?status=1"
$null = Invoke-Api PUT "/api/products/$productId" (@{ price = 149.00; stock = 50 })
$null = Invoke-Api DELETE "/api/products/$productId"

# ---------- 2. 用户模块 ----------
$null = Invoke-Api POST '/api/users/register' @{
    username = 'zhaolei'; password = '123456'; nickname = '赵磊'; phone = '13500135005'; email = 'zhaolei@xd.com'
}
$null = Invoke-Api POST '/api/users/login' @{ username = 'zhaolei'; password = '123456' }
$null = Invoke-Api POST '/api/users/login' @{ username = 'zhaolei'; password = 'wrong-pwd' }
$null = Invoke-Api GET '/api/users/1'
$null = Invoke-Api PUT '/api/users/3/status?status=1'

# ---------- 3. 购物车模块 ----------
$null = Invoke-Api GET '/api/cart/1'
$cart = Invoke-Api POST '/api/cart?userId=1&productId=4&quantity=2'
$newCartId = $cart.data.id
$null = Invoke-Api PUT "/api/cart/$newCartId`?quantity=1"
$null = Invoke-Api DELETE "/api/cart/$newCartId"
$null = Invoke-Api GET '/api/cart/1'

# ---------- 4. 订单模块（下单 → 支付 → 发货 → 收货） ----------
$order = Invoke-Api POST '/api/orders' @{
    userId = 1; cartItemIds = @(1, 2)
    receiverName = '张伟'; receiverPhone = '13800138001'
    receiverAddress = '河南省濮阳市华龙区中原路 1 号'
    userCouponId = 1; remark = '请不要放代收点'
}
$orderId = $order.data.order.id
$orderNo = $order.data.order.orderNo
$null = Invoke-Api PUT "/api/orders/$orderId/pay?payType=1"
$null = Invoke-Api PUT "/api/orders/$orderId/ship?company=%E9%A1%BA%E4%B8%B0%E9%80%9F%E8%BF%90&trackingNo=SF20261217001"
$null = Invoke-Api PUT "/api/orders/$orderId/confirm"
$detail = Invoke-Api GET "/api/orders/$orderNo"
$null = Invoke-Api GET '/api/orders?userId=1&pageNum=1&pageSize=5'
$null = Invoke-Api GET '/api/orders/stat/summary'

# 异常场景 1：已完成订单再次支付，应返回订单状态错误
$null = Invoke-Api PUT "/api/orders/$orderId/pay?payType=1"
# 异常场景 2：取消待支付订单 3，库存与优惠券回滚
$null = Invoke-Api PUT '/api/orders/3/cancel'
# 异常场景 3：库存为 0 的商品无法加入购物车
$null = Invoke-Api POST '/api/cart?userId=2&productId=5&quantity=1'

# ---------- 5. 评价模块 ----------
$itemId = $detail.data.items[0].id
$null = Invoke-Api POST '/api/reviews' @{
    orderItemId = $itemId; rating = 5; content = '降噪很给力，戴着跑步也不掉，值得回购。'; anonymous = 0
}
$null = Invoke-Api GET '/api/reviews/product/1'

# ---------- 6. 优惠券模块 ----------
$null = Invoke-Api GET '/api/coupons'
$null = Invoke-Api POST '/api/coupons/2/receive?userId=4'
$null = Invoke-Api GET '/api/coupons/user/4'

Write-Host "接口测试完成，日志：$logFile"
