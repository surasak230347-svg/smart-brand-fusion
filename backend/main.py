from contextlib import asynccontextmanager
from datetime import date, timedelta
from decimal import Decimal
from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from database import init_database
from models import (
    ActivityLog,
    Category,
    Customer,
    DeliveryNote,
    GoodsReceipt,
    OrderItem,
    Product,
    PurchaseOrder,
    Quotation,
    Receipt,
    RestockRequest,
    SalesOrder,
    User,
    create_db_and_tables,
    get_session,
)

SessionDep = Annotated[Session, Depends(get_session)]


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        create_db_and_tables()
    except Exception as err:
        print(f"[WARNING] Could not auto-init MySQL yet (ensure XAMPP MySQL is running): {err}")
    yield


app = FastAPI(title="Smart Brand Fusion API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": str(exc.detail)})


def _next_code(session: Session, model_cls, field_attr, prefix: str, pad: int = 3) -> str:
    values = session.exec(select(field_attr)).all()
    max_num = 0
    for val in values:
        if not val or not str(val).startswith(prefix):
            continue
        tail = str(val)[len(prefix) :]
        if tail.isdigit():
            max_num = max(max_num, int(tail))
    return f"{prefix}{str(max_num + 1).zfill(pad)}"


def _fetch_bootstrap_data(session: Session) -> dict:
    # 1. Products
    product_rows = session.exec(select(Product).order_by(Product.id_product)).all()
    products = [
        {
            "id": p.id_product,
            "name": p.product_name,
            "category": p.category,
            "unit": p.unit,
            "stock": int(p.stock_qty),
            "exported": int(p.exported_qty),
            "price": float(p.sell_price),
        }
        for p in product_rows
    ]
    cat_rows = session.exec(select(Category)).all()
    categories = sorted(
        {c.category_name for c in cat_rows if c.category_name}
        | {p["category"] for p in products if p["category"]}
    )

    # 2. Customers
    customer_rows = session.exec(select(Customer).order_by(Customer.customer_id)).all()
    customer_map = {c.customer_id: c for c in customer_rows}
    customers = [
        {
            "id": c.customer_id,
            "name": c.customer_name,
            "vatType": c.vat_type,
            "taxId": c.tax_id or "",
            "phone": c.tel or "-",
        }
        for c in customer_rows
    ]

    # 3. Users
    user_rows = session.exec(select(User).order_by(User.user_id)).all()
    user_map = {u.user_id: u for u in user_rows}
    users = [
        {
            "id": u.user_id,
            "username": u.username,
            "role": u.role,
            "active": bool(u.active),
        }
        for u in user_rows
    ]

    # 4. Quotations
    quotation_rows = session.exec(
        select(Quotation).order_by(Quotation.quotation_date.desc(), Quotation.quotation_no.desc())
    ).all()
    quotations = []
    for q in quotation_rows:
        cust = customer_map.get(q.customer_id)
        u = user_map.get(q.sales_user_id)
        quotations.append(
            {
                "quotationNo": q.quotation_no,
                "customerId": q.customer_id,
                "customerName": cust.customer_name if cust else "-",
                "vatType": cust.vat_type if cust else "Exclude 7%",
                "salesUserId": q.sales_user_id,
                "salesUsername": u.username if u else "-",
                "quotationDate": str(q.quotation_date),
                "validUntil": str(q.valid_until),
                "subtotal": float(q.subtotal),
                "vatAmount": float(q.vat_amount),
                "grandTotal": float(q.grand_total),
                "status": q.status,
            }
        )

    # 5. Receipts
    order_rows = session.exec(
        select(SalesOrder).order_by(SalesOrder.order_date.desc(), SalesOrder.order_id.desc())
    ).all()
    order_map = {o.order_id: o for o in order_rows}

    receipt_rows = session.exec(
        select(Receipt).order_by(Receipt.receipt_date.desc(), Receipt.receipt_no.desc())
    ).all()
    receipts = []
    receipts_by_order: dict[str, list[dict]] = {}
    for rec in receipt_rows:
        so = order_map.get(rec.order_id)
        cust = customer_map.get(so.customer_id) if so else None
        item = {
            "receiptNo": rec.receipt_no,
            "orderId": rec.order_id,
            "termNumber": int(rec.term_number),
            "totalTerms": int(rec.total_terms),
            "amountPaid": float(rec.amount_paid),
            "remainingAfter": float(rec.remaining_after),
            "paymentStatus": rec.payment_status,
            "date": str(rec.receipt_date),
            "customer": cust.customer_name if cust else "-",
            "vatType": cust.vat_type if cust else "Exclude 7%",
        }
        receipts.append(item)
        receipts_by_order.setdefault(rec.order_id, []).append(item)

    # 6. Sales Orders + Items + Delivery Notes
    product_map = {p.id_product: p for p in product_rows}
    order_items = session.exec(select(OrderItem)).all()
    item_by_order = {oi.order_id: oi for oi in order_items}
    delivery_notes = session.exec(select(DeliveryNote)).all()
    dn_by_order = {dn.order_id: dn for dn in delivery_notes}

    sales_orders = []
    for so in order_rows:
        cust = customer_map.get(so.customer_id)
        oi = item_by_order.get(so.order_id)
        prod = product_map.get(oi.product_id) if oi else None
        dn = dn_by_order.get(so.order_id)
        order_receipts = receipts_by_order.get(so.order_id, [])
        paid_terms = len(order_receipts)
        total_terms = int(so.total_terms)

        sales_orders.append(
            {
                "id": so.order_id,
                "quotationNo": so.quotation_no,
                "date": str(so.order_date),
                "customerId": so.customer_id,
                "customerName": cust.customer_name if cust else "-",
                "customer": {
                    "id": so.customer_id,
                    "name": cust.customer_name if cust else "-",
                    "vatType": cust.vat_type if cust else "Exclude 7%",
                    "phone": (cust.tel or "-") if cust else "-",
                },
                "productId": oi.product_id if oi else None,
                "productName": prod.product_name if prod else "-",
                "product": {
                    "id": oi.product_id if oi else None,
                    "name": prod.product_name if prod else "-",
                    "price": float(oi.unit_price) if oi else 0.0,
                },
                "orderQty": int(oi.ordered_qty) if oi else 0,
                "canDeliverQty": int(oi.delivered_qty) if oi else 0,
                "shortageQty": int(oi.shortage_qty) if oi else 0,
                "deliveryNo": dn.delivery_no if dn else "",
                "deliveryStatus": dn.delivery_status if dn else "จัดส่งครบตามออเดอร์",
                "vatType": cust.vat_type if cust else "Exclude 7%",
                "paymentPlan": so.payment_plan,
                "totalTerms": total_terms,
                "installments": total_terms,
                "paidInstallments": paid_terms,
                "currentTerm": paid_terms,
                "remainingTerms": max(0, total_terms - paid_terms),
                "grandTotal": float(so.grand_total),
                "totalAmount": float(so.grand_total),
                "paidSoFar": float(so.paid_so_far),
                "remainingBalance": float(so.remaining_balance),
            }
        )

    # 7. Purchase Orders + Goods Receipts
    po_rows = session.exec(
        select(PurchaseOrder).order_by(PurchaseOrder.po_date.desc(), PurchaseOrder.po_no.desc())
    ).all()
    gr_rows = session.exec(select(GoodsReceipt)).all()
    gr_by_po = {gr.po_no: gr for gr in gr_rows}

    purchase_orders = []
    for po in po_rows:
        prod = product_map.get(po.product_id)
        gr = gr_by_po.get(po.po_no)
        purchase_orders.append(
            {
                "poId": po.po_no,
                "productId": po.product_id,
                "productName": prod.product_name if prod else "-",
                "supplier": po.supplier_name,
                "orderedQty": int(po.ordered_qty),
                "poDate": str(po.po_date),
                "status": po.status,
                "grNo": gr.gr_no if gr else "",
                "invoiceRef": gr.supplier_inv_no if gr else "",
                "receivedQty": int(gr.received_qty) if gr else 0,
                "receivedDate": str(gr.received_date) if gr else "",
            }
        )

    # 8. Restock Requests
    req_rows = session.exec(
        select(RestockRequest).order_by(RestockRequest.created_at.desc())
    ).all()
    restock_requests = [
        {
            "reqId": r.req_id,
            "productId": r.product_id,
            "productName": r.product_name,
            "shortageQty": int(r.shortage_qty),
            "customerName": r.customer_name,
            "status": r.status,
            "time": r.created_at.strftime("%H:%M:%S") if r.created_at else "-",
        }
        for r in req_rows
    ]

    # 9. Activity Logs
    log_rows = session.exec(
        select(ActivityLog).order_by(ActivityLog.log_id.desc()).limit(100)
    ).all()
    activity_logs = [
        {
            "id": l.log_id,
            "time": l.created_at.strftime("%H:%M:%S") if l.created_at else "-",
            "actor": l.actor,
            "action": l.action,
            "detail": l.detail,
        }
        for l in log_rows
    ]

    return {
        "products": products,
        "categories": categories,
        "customers": customers,
        "users": users,
        "quotations": quotations,
        "salesOrders": sales_orders,
        "receipts": receipts,
        "purchaseOrders": purchase_orders,
        "restockRequests": restock_requests,
        "activityLogs": activity_logs,
    }


# ---------------- REQUEST SCHEMAS ----------------
class LoginPayload(BaseModel):
    username: str = ""
    password: str = ""
    role: str = "admin"


class RegisterPayload(BaseModel):
    username: str = ""
    password: str = ""
    role: str = "sales"


class ProductCreatePayload(BaseModel):
    name: str = ""
    category: str = "ทั่วไป"
    unit: str = "แพ็ค"
    stock: int = 0
    price: float = 0.0


class ProductUpdatePayload(BaseModel):
    name: str = ""
    category: str = ""
    stock: int = 0
    exported: int = 0
    price: float = 0.0


class RestockPayload(BaseModel):
    qty: int = 50


class CategoryCreatePayload(BaseModel):
    name: str = ""


class CategoryRenamePayload(BaseModel):
    oldName: str = ""
    newName: str = ""


class RestockRequestPayload(BaseModel):
    productId: str
    productName: str
    shortageQty: int = 1
    customerName: str = "-"


class ActivityLogPayload(BaseModel):
    actor: str = "ระบบ"
    action: str = ""
    detail: str = ""


class CustomerPayload(BaseModel):
    name: str = ""
    vatType: str = "Exclude 7%"
    taxId: str = ""
    phone: str = ""


class QuotationPayload(BaseModel):
    customerId: str
    salesUserId: str = "U002"
    subtotal: float = 0.0
    vatAmount: float = 0.0
    grandTotal: float = 0.0


class SalesOrderPayload(BaseModel):
    customerId: str
    productId: str
    orderedQty: int = 1
    paymentPlan: str = "full"
    firstPayAmount: float = 0.0
    quotationNo: str | None = None


class PayOrderPayload(BaseModel):
    amount: float | None = None


class PurchaseOrderPayload(BaseModel):
    productId: str
    supplier: str = "ซัพพลายเออร์ทั่วไป"
    orderedQty: int = 1


class ReceivePoPayload(BaseModel):
    invoiceRef: str = ""
    receivedQty: int = 0
    verified: bool = True


class UserCreatePayload(BaseModel):
    username: str = ""
    role: str = "sales"
    password: str = "hash_1234"


class UserUpdatePayload(BaseModel):
    role: str | None = None
    active: bool | None = None


# ---------------- ROUTES ----------------
@app.get("/")
def index():
    return {"service": "Smart Brand Fusion FastAPI Backend", "status": "running"}


@app.get("/api/health")
def health(session: SessionDep):
    try:
        session.exec(select(User).limit(1)).first()
        return {"ok": True, "database": "smart_brand_fusion"}
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/init-db")
def api_init_db():
    try:
        init_database()
        return {"ok": True}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/bootstrap")
def api_bootstrap(session: SessionDep):
    try:
        return _fetch_bootstrap_data(session)
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=500,
            detail=f"ไม่สามารถเชื่อมต่อฐานข้อมูล XAMPP MySQL ได้: {exc}",
        )


@app.post("/api/auth/login")
def api_login(payload: LoginPayload, session: SessionDep):
    username = payload.username.strip()
    password = payload.password.strip()
    role = payload.role.strip()

    if not username or not password:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน")

    user_row = session.exec(
        select(User).where(User.username == username, User.role == role)
    ).first()
    if not user_row:
        raise HTTPException(status_code=401, detail="ไม่พบชื่อผู้ใช้งานหรือตำแหน่งไม่ตรงกันในฐานข้อมูล")
    if not user_row.active:
        raise HTTPException(status_code=403, detail="บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมิน")
    if user_row.password_hash != password and user_row.password_hash != f"hash_{password}":
        raise HTTPException(status_code=401, detail="รหัสผ่านไม่ถูกต้อง")

    return {
        "id": user_row.user_id,
        "username": user_row.username,
        "role": user_row.role,
        "isSuperUser": user_row.role == "admin",
    }


@app.post("/api/auth/register", status_code=201)
def api_register(payload: RegisterPayload, session: SessionDep):
    username = payload.username.strip()
    password = payload.password.strip()
    role = payload.role.strip()

    if not username or not password:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อผู้ใช้งานและรหัสผ่าน")
    if len(password) < 4:
        raise HTTPException(status_code=400, detail="รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร")
    if role not in ("admin", "sales", "account", "warehouse"):
        raise HTTPException(status_code=400, detail="ตำแหน่งผู้ใช้งานไม่ถูกต้อง")

    existing = session.exec(select(User).where(User.username == username)).first()
    if existing:
        raise HTTPException(status_code=409, detail="ชื่อผู้ใช้งานนี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น")

    user_id = _next_code(session, User, User.user_id, "U", pad=3)
    new_user = User(
        user_id=user_id,
        username=username,
        password_hash=f"hash_{password}",
        role=role,
    )
    session.add(new_user)
    session.commit()
    return {
        "id": user_id,
        "username": username,
        "role": role,
        "isSuperUser": role == "admin",
    }


# ---------------- PRODUCTS & CATEGORIES ----------------
@app.post("/api/products", status_code=201)
def create_product(payload: ProductCreatePayload, session: SessionDep):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อสินค้า")

    prod_id = _next_code(session, Product, Product.id_product, "P", pad=3)
    cat_name = (payload.category or "ทั่วไป").strip()
    if not session.get(Category, cat_name):
        session.add(Category(category_name=cat_name))
    new_prod = Product(
        id_product=prod_id,
        product_name=name,
        category=cat_name,
        unit=(payload.unit or "แพ็ค").strip(),
        stock_qty=max(0, int(payload.stock)),
        exported_qty=0,
        sell_price=Decimal(str(max(0.0, float(payload.price)))),
    )
    session.add(new_prod)
    session.commit()
    return {"id": prod_id}


@app.put("/api/products/{prod_id}")
def update_product(prod_id: str, payload: ProductUpdatePayload, session: SessionDep):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อสินค้า")

    prod = session.get(Product, prod_id)
    if not prod:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")

    prod.product_name = name
    prod.category = payload.category.strip() or prod.category
    prod.stock_qty = max(0, int(payload.stock))
    prod.exported_qty = max(0, int(payload.exported))
    prod.sell_price = Decimal(str(max(0.0, float(payload.price))))
    session.add(prod)
    session.commit()
    return {"ok": True}


@app.post("/api/products/{prod_id}/restock")
def restock_product(prod_id: str, payload: RestockPayload, session: SessionDep):
    prod = session.get(Product, prod_id)
    if not prod:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")
    prod.stock_qty += max(1, int(payload.qty))
    session.add(prod)
    session.commit()
    return {"ok": True}


@app.delete("/api/products/{prod_id}")
def delete_product(prod_id: str, session: SessionDep):
    prod = session.get(Product, prod_id)
    if not prod:
        raise HTTPException(status_code=404, detail="ไม่พบสินค้า")
    try:
        session.delete(prod)
        session.commit()
        return {"ok": True}
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"ไม่สามารถลบสินค้านี้ได้เนื่องจากมีรายการอ้างอิงในออเดอร์หรือใบสั่งซื้อ ({exc})",
        )


@app.post("/api/categories", status_code=201)
def create_category(payload: CategoryCreatePayload, session: SessionDep):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อหมวดหมู่")
    if not session.get(Category, name):
        session.add(Category(category_name=name))
        session.commit()
    return {"name": name}


@app.delete("/api/categories/{cat_name}")
def delete_category(cat_name: str, session: SessionDep, fallback: str = "ทั่วไป"):
    target = cat_name.strip()
    fb = fallback.strip() or "ทั่วไป"
    rows = session.exec(select(Product).where(Product.category == target)).all()
    if rows:
        if not session.get(Category, fb):
            session.add(Category(category_name=fb))
        for p in rows:
            p.category = fb
            session.add(p)
    cat_obj = session.get(Category, target)
    if cat_obj:
        session.delete(cat_obj)
    session.commit()
    return {"ok": True}


@app.post("/api/categories/rename")
def rename_category(payload: CategoryRenamePayload, session: SessionDep):
    old_name = payload.oldName.strip()
    new_name = payload.newName.strip()
    if not old_name or not new_name:
        raise HTTPException(status_code=400, detail="กรุณาระบุชื่อหมวดหมู่เดิมและใหม่")

    if not session.get(Category, new_name):
        session.add(Category(category_name=new_name))
    old_cat = session.get(Category, old_name)
    if old_cat and old_name != new_name:
        session.delete(old_cat)

    rows = session.exec(select(Product).where(Product.category == old_name)).all()
    for p in rows:
        p.category = new_name
        session.add(p)
    session.commit()
    return {"ok": True}


# ---------------- CUSTOMERS ----------------
@app.post("/api/customers", status_code=201)
def create_customer(payload: CustomerPayload, session: SessionDep):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อลูกค้า")

    cust_id = _next_code(session, Customer, Customer.customer_id, "C", pad=3)
    new_cust = Customer(
        customer_id=cust_id,
        customer_name=name,
        vat_type=payload.vatType or "Exclude 7%",
        tax_id=payload.taxId.strip() or None,
        tel=payload.phone.strip() or None,
    )
    session.add(new_cust)
    session.commit()
    return {"id": cust_id}


@app.put("/api/customers/{cust_id}")
def update_customer(cust_id: str, payload: CustomerPayload, session: SessionDep):
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อลูกค้า")

    cust = session.get(Customer, cust_id)
    if not cust:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลลูกค้า")

    cust.customer_name = name
    cust.vat_type = payload.vatType or "Exclude 7%"
    cust.tax_id = payload.taxId.strip() or None
    cust.tel = payload.phone.strip() or None
    session.add(cust)
    session.commit()
    return {"ok": True}


@app.delete("/api/customers/{cust_id}")
def delete_customer(cust_id: str, session: SessionDep):
    cust = session.get(Customer, cust_id)
    if not cust:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลลูกค้า")
    try:
        session.delete(cust)
        session.commit()
        return {"ok": True}
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"ไม่สามารถลบลูกค้านี้ได้เนื่องจากมีใบเสนอราคาหรือออเดอร์อ้างอิง ({exc})",
        )


# ---------------- QUOTATIONS ----------------
@app.post("/api/quotations", status_code=201)
def create_quotation(payload: QuotationPayload, session: SessionDep):
    sales_user_id = payload.salesUserId
    if not session.get(User, sales_user_id):
        first_user = session.exec(select(User).order_by(User.user_id)).first()
        sales_user_id = first_user.user_id if first_user else "U001"

    today = date.today()
    valid_until = today + timedelta(days=15)
    qt_no = _next_code(session, Quotation, Quotation.quotation_no, "QT-2026-", pad=3)

    new_qt = Quotation(
        quotation_no=qt_no,
        customer_id=payload.customerId,
        sales_user_id=sales_user_id,
        quotation_date=today,
        valid_until=valid_until,
        subtotal=Decimal(str(payload.subtotal)),
        vat_amount=Decimal(str(payload.vatAmount)),
        grand_total=Decimal(str(payload.grandTotal)),
        status="รอลูกค้าอนุมัติ",
    )
    session.add(new_qt)
    session.commit()
    return {"quotationNo": qt_no}


# ---------------- SALES ORDERS + ORDER ITEMS + DELIVERY NOTES + RECEIPTS ----------------
@app.post("/api/sales-orders", status_code=201)
def create_sales_order(payload: SalesOrderPayload, session: SessionDep):
    cust = session.get(Customer, payload.customerId)
    prod = session.get(Product, payload.productId)
    if not cust or not prod:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลลูกค้าหรือสินค้า")

    ordered_qty = max(1, int(payload.orderedQty))
    stock_qty = int(prod.stock_qty)
    unit_price = float(prod.sell_price)
    delivered_qty = min(ordered_qty, stock_qty)
    shortage_qty = max(0, ordered_qty - stock_qty)

    base_subtotal = ordered_qty * unit_price
    grand_total = round(base_subtotal * 1.07, 2) if cust.vat_type == "Exclude 7%" else round(base_subtotal, 2)

    payment_plan = payload.paymentPlan or "full"
    total_terms = 1 if payment_plan == "full" else (2 if payment_plan == "split2" else 3)
    effective_first = grand_total if payment_plan == "full" else min(max(0.0, float(payload.firstPayAmount)), grand_total)
    remaining = max(0.0, round(grand_total - effective_first, 2))

    order_id = _next_code(session, SalesOrder, SalesOrder.order_id, "SO-2026-", pad=3)
    dn_no = _next_code(session, DeliveryNote, DeliveryNote.delivery_no, "DN-2026-", pad=3)
    rec_no = _next_code(session, Receipt, Receipt.receipt_no, "REC-2026-", pad=3)

    session.add(
        SalesOrder(
            order_id=order_id,
            quotation_no=payload.quotationNo,
            customer_id=cust.customer_id,
            payment_plan=payment_plan,
            total_terms=total_terms,
            grand_total=Decimal(str(grand_total)),
            paid_so_far=Decimal(str(effective_first)),
            remaining_balance=Decimal(str(remaining)),
        )
    )
    session.flush()

    session.add(
        OrderItem(
            order_id=order_id,
            product_id=prod.id_product,
            ordered_qty=ordered_qty,
            delivered_qty=delivered_qty,
            shortage_qty=shortage_qty,
            unit_price=Decimal(str(unit_price)),
        )
    )

    if delivered_qty > 0:
        prod.stock_qty -= delivered_qty
        prod.exported_qty += delivered_qty
        session.add(prod)

    dn_status = "จัดส่งครบตามออเดอร์" if shortage_qty == 0 else "จัดส่งบางส่วน/ค้างส่ง"
    session.add(
        DeliveryNote(
            delivery_no=dn_no,
            order_id=order_id,
            delivered_qty_total=delivered_qty,
            shortage_qty_total=shortage_qty,
            delivery_status=dn_status,
        )
    )

    if effective_first > 0:
        session.add(
            Receipt(
                receipt_no=rec_no,
                order_id=order_id,
                term_number=1,
                total_terms=total_terms,
                amount_paid=Decimal(str(effective_first)),
                remaining_after=Decimal(str(remaining)),
                payment_status="ออกใบเสร็จเรียบร้อย",
            )
        )

    if payload.quotationNo:
        qt = session.get(Quotation, payload.quotationNo)
        if qt:
            qt.status = "อนุมัติเป็นออเดอร์แล้ว"
            session.add(qt)

    session.commit()
    return {
        "orderId": order_id,
        "deliveryNo": dn_no,
        "receiptNo": rec_no,
        "grandTotal": grand_total,
        "deliveredQty": delivered_qty,
        "shortageQty": shortage_qty,
    }


@app.post("/api/sales-orders/{order_id}/pay", status_code=201)
def record_order_payment(order_id: str, payload: PayOrderPayload, session: SessionDep):
    order = session.get(SalesOrder, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="ไม่พบเลขที่ใบแจ้งหนี้")

    cust = session.get(Customer, order.customer_id)
    paid_terms = len(session.exec(select(Receipt).where(Receipt.order_id == order_id)).all())
    total_terms = int(order.total_terms)
    remaining_balance = float(order.remaining_balance)

    if remaining_balance <= 0:
        raise HTTPException(status_code=400, detail="บิลนี้ชำระครบถ้วนแล้ว")

    next_term = min(total_terms, paid_terms + 1)
    if payload.amount is not None:
        pay_amount = min(max(0.01, float(payload.amount)), remaining_balance)
    elif next_term >= total_terms:
        pay_amount = remaining_balance
    else:
        remaining_terms_count = max(1, total_terms - paid_terms)
        pay_amount = round(remaining_balance / remaining_terms_count, 2)

    new_paid = round(float(order.paid_so_far) + pay_amount, 2)
    new_remaining = max(0.0, round(float(order.grand_total) - new_paid, 2))
    rec_no = _next_code(session, Receipt, Receipt.receipt_no, "REC-2026-", pad=3)

    order.paid_so_far = Decimal(str(new_paid))
    order.remaining_balance = Decimal(str(new_remaining))
    session.add(order)

    session.add(
        Receipt(
            receipt_no=rec_no,
            order_id=order_id,
            term_number=next_term,
            total_terms=total_terms,
            amount_paid=Decimal(str(pay_amount)),
            remaining_after=Decimal(str(new_remaining)),
            payment_status="ออกใบเสร็จเรียบร้อย",
        )
    )
    session.commit()

    return {
        "receiptNo": rec_no,
        "invoiceId": order_id,
        "customer": cust.customer_name if cust else "-",
        "vatType": cust.vat_type if cust else "Exclude 7%",
        "paidTerm": f"{next_term} / {total_terms}",
        "termNumber": next_term,
        "totalTerms": total_terms,
        "amount": pay_amount,
        "paidSoFar": new_paid,
        "remainingBalance": new_remaining,
    }


@app.delete("/api/sales-orders/{order_id}")
def delete_sales_order(order_id: str, session: SessionDep):
    for rec in session.exec(select(Receipt).where(Receipt.order_id == order_id)).all():
        session.delete(rec)
    for dn in session.exec(select(DeliveryNote).where(DeliveryNote.order_id == order_id)).all():
        session.delete(dn)
    for oi in session.exec(select(OrderItem).where(OrderItem.order_id == order_id)).all():
        session.delete(oi)
    so = session.get(SalesOrder, order_id)
    if so:
        session.delete(so)
    session.commit()
    return {"ok": True}


# ---------------- PURCHASE ORDERS & GOODS RECEIPTS ----------------
@app.post("/api/purchase-orders", status_code=201)
def create_purchase_order(payload: PurchaseOrderPayload, session: SessionDep):
    po_no = _next_code(session, PurchaseOrder, PurchaseOrder.po_no, "PO-2026-", pad=3)
    new_po = PurchaseOrder(
        po_no=po_no,
        product_id=payload.productId,
        supplier_name=(payload.supplier or "ซัพพลายเออร์ทั่วไป").strip(),
        ordered_qty=max(1, int(payload.orderedQty)),
        po_date=date.today(),
        status="รอตรวจรับสินค้า",
    )
    session.add(new_po)
    session.commit()
    return {"poId": po_no}


@app.post("/api/purchase-orders/{po_no}/receive", status_code=201)
def receive_purchase_order(po_no: str, payload: ReceivePoPayload, session: SessionDep):
    invoice_ref = payload.invoiceRef.strip()
    if not invoice_ref:
        raise HTTPException(status_code=400, detail="กรุณาระบุเลขที่ใบกำกับสินค้าจากซัพพลายเออร์")

    po = session.get(PurchaseOrder, po_no)
    if not po:
        raise HTTPException(status_code=404, detail="ไม่พบใบสั่งซื้อ")
    if po.status == "ตรวจรับเข้าคลังแล้ว":
        raise HTTPException(status_code=400, detail="ใบสั่งซื้อนี้ตรวจรับเข้าคลังแล้ว")

    received_qty = max(0, int(payload.receivedQty))
    gr_no = _next_code(session, GoodsReceipt, GoodsReceipt.gr_no, "GR-2026-", pad=3)

    session.add(
        GoodsReceipt(
            gr_no=gr_no,
            po_no=po_no,
            supplier_inv_no=invoice_ref,
            received_qty=received_qty,
            control_01_verified=bool(payload.verified),
        )
    )
    po.status = "ตรวจรับเข้าคลังแล้ว"
    session.add(po)

    prod = session.get(Product, po.product_id)
    if prod:
        prod.stock_qty += received_qty
        session.add(prod)

    session.commit()
    return {"grNo": gr_no, "poId": po_no}


@app.delete("/api/purchase-orders/{po_no}")
def delete_purchase_order(po_no: str, session: SessionDep):
    for gr in session.exec(select(GoodsReceipt).where(GoodsReceipt.po_no == po_no)).all():
        session.delete(gr)
    po = session.get(PurchaseOrder, po_no)
    if po:
        session.delete(po)
    session.commit()
    return {"ok": True}


# ---------------- USERS ----------------
@app.post("/api/users", status_code=201)
def create_user(payload: UserCreatePayload, session: SessionDep):
    username = payload.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="กรุณากรอกชื่อผู้ใช้งาน")

    user_id = _next_code(session, User, User.user_id, "U", pad=3)
    session.add(
        User(
            user_id=user_id,
            username=username,
            password_hash=(payload.password or "hash_1234").strip(),
            role=payload.role or "sales",
        )
    )
    session.commit()
    return {"id": user_id}


@app.put("/api/users/{user_id}")
def update_user(user_id: str, payload: UserUpdatePayload, session: SessionDep):
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="ไม่พบผู้ใช้งาน")
    if payload.role is not None:
        user.role = payload.role
    if payload.active is not None:
        user.active = payload.active
    session.add(user)
    session.commit()
    return {"ok": True}


@app.delete("/api/users/{user_id}")
def delete_user(user_id: str, session: SessionDep):
    user = session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="ไม่พบผู้ใช้งาน")
    try:
        session.delete(user)
        session.commit()
        return {"ok": True}
    except SQLAlchemyError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail=f"ไม่สามารถลบผู้ใช้นี้ได้เนื่องจากมีใบเสนอราคาอ้างอิง ({exc})",
        )


# ---------------- RESTOCK REQUESTS & ACTIVITY LOGS ----------------
@app.post("/api/restock-requests", status_code=201)
def create_restock_request(payload: RestockRequestPayload, session: SessionDep):
    req_id = _next_code(session, RestockRequest, RestockRequest.req_id, "REQ-", pad=4)
    new_req = RestockRequest(
        req_id=req_id,
        product_id=payload.productId,
        product_name=payload.productName,
        shortage_qty=max(1, int(payload.shortageQty)),
        customer_name=payload.customerName or "-",
        status="รอดำเนินการ",
    )
    session.add(new_req)
    session.commit()
    return {"reqId": req_id}


@app.delete("/api/restock-requests/{req_id}")
def delete_restock_request(req_id: str, session: SessionDep):
    req_obj = session.get(RestockRequest, req_id)
    if req_obj:
        session.delete(req_obj)
        session.commit()
    return {"ok": True}


@app.post("/api/logs", status_code=201)
def create_activity_log(payload: ActivityLogPayload, session: SessionDep):
    if not payload.action.strip():
        return {"ok": True}
    session.add(
        ActivityLog(
            actor=(payload.actor or "ระบบ").strip(),
            action=payload.action.strip(),
            detail=(payload.detail or "").strip()[:255],
        )
    )
    session.commit()
    return {"ok": True}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=5000, reload=False)
