"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft, Package, CreditCard, Truck, User, MapPin, Mail, Phone, Calendar, Trash2, Download, RefreshCw, Link2, Save, Clock, Image as ImageIcon, Eye, ExternalLink, AlertCircle, UploadCloud } from "lucide-react"

export default function AdminOrderDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const [order, setOrder] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [deletingPhoto, setDeletingPhoto] = useState(false)
  const [photoLoadErrors, setPhotoLoadErrors] = useState<Record<string, boolean>>({})

  // Courier assignment state
  const [configuredCouriers, setConfiguredCouriers] = useState<{name:string;code:string}[]>([])
  const [courierForm, setCourierForm] = useState({
    courierName: '', trackingId: '', courierStatus: '', estimatedDeliveryDate: '', timelineNote: '', timelineLocation: ''
  })
  const [savingCourier, setSavingCourier] = useState(false)

  const fetchOrder = async () => {
    try {
      const res = await fetch(`/api/admin/orders/${params.id}`)
      const data = await res.json()
      if (data.order) setOrder(data.order)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (params.id) {
      fetchOrder()
    }
    // Load configured couriers for picker
    fetch('/api/admin/settings/couriers')
      .then(r => r.json())
      .then(d => setConfiguredCouriers((d.couriers ?? []).filter((c:any) => c.enabled)))
      .catch(() => {})
  }, [params.id])

  // Sync courier form when order loads
  useEffect(() => {
    if (order) {
      setCourierForm(prev => ({
        ...prev,
        courierName: order.courier?.name || '',
        trackingId: order.courier?.trackingId || '',
        courierStatus: order.courierStatus || '',
        estimatedDeliveryDate: order.estimatedDeliveryDate
          ? new Date(order.estimatedDeliveryDate).toISOString().slice(0,10)
          : '',
      }))
    }
  }, [order?._id])

  const updateStatus = async (type: 'fulfillment' | 'payment', status: string) => {
    setUpdating(true)
    try {
      const payload = type === 'fulfillment' 
        ? { fulfillmentStatus: status } 
        : { paymentStatus: status }

      const res = await fetch(`/api/admin/orders/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })

      if (res.ok) {
        await fetchOrder()
      } else {
        alert("Failed to update status")
      }
    } catch (err) {
      console.error(err)
      alert("Error updating status")
    } finally {
      setUpdating(false)
    }
  }

  const saveCourierInfo = async () => {
    setSavingCourier(true)
    try {
      const payload: any = {}
      if (courierForm.courierName)          payload.courierName          = courierForm.courierName
      if (courierForm.trackingId)           payload.trackingId           = courierForm.trackingId
      if (courierForm.courierStatus)        payload.courierStatus        = courierForm.courierStatus
      if (courierForm.estimatedDeliveryDate) payload.estimatedDeliveryDate = courierForm.estimatedDeliveryDate
      if (courierForm.timelineNote)         payload.timelineNote         = courierForm.timelineNote
      if (courierForm.timelineLocation)     payload.timelineLocation     = courierForm.timelineLocation

      const res = await fetch(`/api/admin/orders/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        await fetchOrder()
        setCourierForm(prev => ({ ...prev, timelineNote: '', timelineLocation: '' }))
      } else {
        alert('Failed to update courier info')
      }
    } catch {
      alert('Error saving courier info')
    } finally {
      setSavingCourier(false)
    }
  }

  const deleteOrder = async () => {
    if (!window.confirm("Are you sure you want to delete this order? This action cannot be undone.")) return;
    setUpdating(true)
    try {
      const res = await fetch(`/api/admin/orders/${params.id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        router.push("/admin/orders");
      } else {
        alert("Failed to delete order");
      }
    } catch (err) {
      console.error(err);
      alert("Error deleting order");
    } finally {
      setUpdating(false);
    }
  }

  const handleRegenerateInvoice = async () => {
    setRegenerating(true)
    try {
      const res = await fetch(`/api/admin/orders/${params.id}/invoice/regenerate`, {
        method: "POST",
      })
      const data = await res.json()
      if (res.ok && data.invoiceUrl) {
        window.open(data.invoiceUrl, "_blank")
      } else {
        alert("Failed to regenerate invoice: " + (data.error || "Unknown error"))
      }
    } catch (err) {
      console.error(err)
      alert("Error regenerating invoice")
    } finally {
      setRegenerating(false)
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setUploadingPhoto(true)
    try {
      const formData = new FormData()
      Array.from(files).forEach((file) => {
        formData.append("photos", file)
      })
      const res = await fetch(`/api/admin/orders/${params.id}/photo/retry`, {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (res.ok) {
        alert("Photo(s) uploaded successfully to Google Drive!")
        await fetchOrder()
      } else {
        alert("Upload failed: " + (data.error || "Unknown error"))
      }
    } catch (err: unknown) {
      console.error(err)
      alert("Error uploading photo(s)")
    } finally {
      setUploadingPhoto(false)
      e.target.value = ""
    }
  }

  const handleDeletePhoto = async (fileId?: string) => {
    const confirmMsg = fileId
      ? "Are you sure you want to delete this customer photo from Google Drive? This action cannot be undone."
      : "Are you sure you want to delete ALL customer photos from Google Drive? This action cannot be undone."
    if (!window.confirm(confirmMsg)) return
    setDeletingPhoto(true)
    try {
      const url = fileId
        ? `/api/admin/orders/${params.id}/photo?fileId=${encodeURIComponent(fileId)}`
        : `/api/admin/orders/${params.id}/photo`
      const res = await fetch(url, {
        method: "DELETE",
      })
      const data = await res.json()
      if (res.ok) {
        alert("Photo deleted successfully.")
        await fetchOrder()
      } else {
        alert("Failed to delete photo: " + (data.error || "Unknown error"))
      }
    } catch (err) {
      console.error(err)
      alert("Error deleting photo")
    } finally {
      setDeletingPhoto(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
      </div>
    )
  }

  if (!order) {
    return (
      <div className="text-center py-12">
        <h2 className="text-2xl font-semibold text-gray-900">Order not found</h2>
        <Link href="/admin/orders" className="text-blue-600 hover:underline mt-4 inline-block">
          Return to Orders
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/orders" className="p-2 hover:bg-gray-100 rounded-full transition-colors">
            <ArrowLeft size={20} className="text-gray-600" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Order #{order._id.slice(-8).toUpperCase()}</h1>
            <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
              <Calendar size={14} />
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
           <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
            order.fulfillmentStatus === 'delivered' ? 'bg-green-100 text-green-800' : 
            order.fulfillmentStatus === 'shipped' ? 'bg-blue-100 text-blue-800' :
            order.fulfillmentStatus === 'processing' ? 'bg-yellow-100 text-yellow-800' :
            'bg-gray-100 text-gray-800'
          }`}>
            {order.fulfillmentStatus || 'Unfulfilled'}
          </span>
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
            order.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
          }`}>
            {order.paymentStatus || 'Pending'}
          </span>
          {/* ── Invoice Actions ── */}
          <a
            href={`/api/orders/${order._id}/invoice`}
            target="_blank"
            rel="noopener noreferrer"
            download={`Invoice-${order.invoiceNumber || order._id}.pdf`}
            className="inline-flex items-center gap-1.5 ml-2 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
            title="Download Invoice PDF"
          >
            <Download size={14} />
            Invoice
          </a>
          <button
            onClick={handleRegenerateInvoice}
            disabled={regenerating || updating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Regenerate Invoice PDF"
          >
            <RefreshCw size={14} className={regenerating ? 'animate-spin' : ''} />
            {regenerating ? 'Regenerating...' : 'Regen'}
          </button>
          <button 
            onClick={deleteOrder}
            disabled={updating}
            className="ml-2 p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors disabled:opacity-50"
            title="Delete Order"
          >
            <Trash2 size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Order Items & Status */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Status Updates */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Update Status</h2>
            <div className="flex flex-col sm:flex-row gap-6">
              <div className="flex-1 space-y-2">
                <label className="text-sm font-medium text-gray-700 block">Fulfillment Status</label>
                <select 
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2.5 disabled:opacity-50"
                  value={order.fulfillmentStatus || 'unfulfilled'}
                  onChange={(e) => updateStatus('fulfillment', e.target.value)}
                  disabled={updating}
                >
                  <option value="unfulfilled">Unfulfilled</option>
                  <option value="processing">Processing</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                </select>
              </div>
              <div className="flex-1 space-y-2">
                <label className="text-sm font-medium text-gray-700 block">Payment Status</label>
                <select 
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 p-2.5 disabled:opacity-50"
                  value={order.paymentStatus || 'pending'}
                  onChange={(e) => updateStatus('payment', e.target.value)}
                  disabled={updating}
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Customer Photo Section */}
          {(() => {
            const photosList: any[] = order.customPhotos?.length > 0
              ? order.customPhotos
              : order.customPhoto?.driveFileId
              ? [order.customPhoto]
              : [];

            return (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <ImageIcon className="text-blue-500" size={20} />
                    Customer Custom Photos
                    {photosList.length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded-full">
                        {photosList.length} {photosList.length === 1 ? "Photo" : "Photos"}
                      </span>
                    )}
                  </h2>
                  <div className="flex items-center gap-2">
                    {order.customPhoto?.uploadStatus && (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                          order.customPhoto.uploadStatus === "uploaded"
                            ? "bg-green-100 text-green-800"
                            : order.customPhoto.uploadStatus === "uploading"
                            ? "bg-blue-100 text-blue-800"
                            : order.customPhoto.uploadStatus === "failed"
                            ? "bg-red-100 text-red-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {order.customPhoto.uploadStatus}
                      </span>
                    )}
                    {photosList.length > 0 && (
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-medium rounded-lg transition-colors">
                        <UploadCloud size={14} />
                        {uploadingPhoto ? "Uploading..." : "Add Photos"}
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {photosList.length > 0 ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {photosList.map((photo: any, idx: number) => {
                        const isUploaded = photo.uploadStatus === "uploaded" && photo.driveFileId;
                        return (
                          <div
                            key={photo.driveFileId || idx}
                            className="rounded-xl border border-gray-200 overflow-hidden bg-gray-50 flex flex-col shadow-xs"
                          >
                            <div className="relative aspect-[4/3] bg-white flex items-center justify-center overflow-hidden border-b border-gray-100 group">
                              {isUploaded ? (
                                photoLoadErrors[photo.driveFileId] ? (
                                  <div className="p-3 text-center text-xs text-gray-400 flex flex-col items-center justify-center gap-1.5 h-full">
                                    <ImageIcon size={24} className="text-gray-300" />
                                    <span>Failed to load preview</span>
                                    <a
                                      href={`https://drive.google.com/file/d/${photo.driveFileId}/view`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-600 hover:underline inline-flex items-center gap-1 text-[11px] font-medium mt-1"
                                    >
                                      <ExternalLink size={12} /> View on Drive
                                    </a>
                                  </div>
                                ) : (
                                  <a
                                    href={`/api/admin/orders/${order._id}/photo?fileId=${photo.driveFileId}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full h-full block cursor-zoom-in"
                                    title="Click to view full photo"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={`/api/admin/orders/${order._id}/photo?fileId=${photo.driveFileId}&thumbnail=true`}
                                      alt={photo.fileName || `Customer Photo ${idx + 1}`}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      loading="lazy"
                                      onError={() => {
                                        setPhotoLoadErrors(prev => ({ ...prev, [photo.driveFileId]: true }));
                                      }}
                                    />
                                  </a>
                                )
                              ) : (
                                <div className="p-3 text-center text-xs text-gray-400">
                                  <ImageIcon size={24} className="mx-auto mb-1 text-gray-300" />
                                  <span>{photo.uploadStatus || "Pending"}</span>
                                </div>
                              )}
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-mono pointer-events-none">
                                #{idx + 1}
                              </span>
                            </div>

                            <div className="p-2.5 bg-white text-xs space-y-2">
                              <div>
                                <p className="font-medium text-gray-900 truncate" title={photo.fileName}>
                                  {photo.fileName || `Photo ${idx + 1}`}
                                </p>
                                {photo.fileSize > 0 && (
                                  <p className="text-gray-400 text-[10px]">
                                    {(photo.fileSize / (1024 * 1024)).toFixed(2)} MB
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 pt-1 border-t border-gray-100">
                                {isUploaded && (
                                  <>
                                    <a
                                      href={`/api/admin/orders/${order._id}/photo?fileId=${photo.driveFileId}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 hover:bg-gray-100 text-gray-700 rounded transition-colors"
                                      title="View photo in new tab"
                                    >
                                      <Eye size={14} />
                                    </a>
                                    <a
                                      href={`https://drive.google.com/file/d/${photo.driveFileId}/view`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1 hover:bg-blue-50 text-blue-600 rounded transition-colors"
                                      title="Open in Google Drive"
                                    >
                                      <ExternalLink size={14} />
                                    </a>
                                    <a
                                      href={`/api/admin/orders/${order._id}/photo?fileId=${photo.driveFileId}&download=true`}
                                      download
                                      className="p-1 hover:bg-green-50 text-green-600 rounded transition-colors"
                                      title="Download photo"
                                    >
                                      <Download size={14} />
                                    </a>
                                  </>
                                )}
                                <button
                                  onClick={() => handleDeletePhoto(photo.driveFileId)}
                                  disabled={deletingPhoto}
                                  className="p-1 text-red-500 hover:bg-red-50 rounded ml-auto transition-colors"
                                  title="Delete this photo"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex justify-between items-center pt-2 border-t border-gray-100 text-xs text-gray-500">
                      <span>Total {photosList.length} photo(s) securely stored on Google Drive</span>
                      <button
                        onClick={() => handleDeletePhoto()}
                        disabled={deletingPhoto}
                        className="text-red-600 hover:text-red-700 hover:underline"
                      >
                        Delete All Photos
                      </button>
                    </div>
                  </div>
                ) : order.customPhoto?.uploadStatus === "failed" ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                      <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Drive Upload Failed</p>
                        <p className="mt-0.5">{order.customPhoto.uploadError || "An error occurred while uploading to Google Drive."}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-gray-500">Upload replacement customer photos directly to Drive:</p>
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors">
                        <UploadCloud size={14} />
                        {uploadingPhoto ? "Uploading..." : "Upload Photos"}
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handlePhotoUpload}
                          disabled={uploadingPhoto}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs text-gray-500 py-2">
                    <p>No customer photos attached for this order.</p>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-lg transition-colors">
                      <UploadCloud size={13} />
                      {uploadingPhoto ? "Uploading..." : "Attach Photos"}
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handlePhotoUpload}
                        disabled={uploadingPhoto}
                      />
                    </label>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Courier Assignment */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Truck className="text-indigo-400" size={20} /> Courier Assignment
            </h2>

            {/* Current courier badge */}
            {order.courier?.name && (
              <div className="flex items-center gap-3 px-4 py-3 bg-indigo-50 border border-indigo-100 rounded-xl text-sm">
                <Truck size={16} className="text-indigo-500" />
                <span className="font-medium text-indigo-800">{order.courier.name}</span>
                {order.courier.trackingId && (
                  <>
                    <span className="text-indigo-300">·</span>
                    <code className="text-indigo-700">{order.courier.trackingId}</code>
                  </>
                )}
                {order.courier.trackingUrl && (
                  <a href={order.courier.trackingUrl} target="_blank" rel="noopener noreferrer"
                     className="ml-auto flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium">
                    <Link2 size={12} /> Track Live
                  </a>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Courier Name */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Courier Service</label>
                {configuredCouriers.length > 0 ? (
                  <select
                    className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                    value={courierForm.courierName}
                    onChange={e => setCourierForm(p => ({ ...p, courierName: e.target.value }))}
                  >
                    <option value="">Select courier…</option>
                    {configuredCouriers.map(c => (
                      <option key={c.code} value={c.name}>{c.name}</option>
                    ))}
                    <option value="__manual">Other (type below)</option>
                  </select>
                ) : (
                  <input
                    value={courierForm.courierName}
                    onChange={e => setCourierForm(p => ({ ...p, courierName: e.target.value }))}
                    placeholder="e.g. Steadfast"
                    className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                )}
                {courierForm.courierName === '__manual' && (
                  <input
                    value=""
                    onChange={e => setCourierForm(p => ({ ...p, courierName: e.target.value }))}
                    placeholder="Enter courier name…"
                    className="mt-2 w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                )}
              </div>

              {/* Tracking ID */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Tracking ID</label>
                <input
                  value={courierForm.trackingId}
                  onChange={e => setCourierForm(p => ({ ...p, trackingId: e.target.value }))}
                  placeholder="Consignment / tracking number"
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Courier Status */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Courier Status</label>
                <select
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                  value={courierForm.courierStatus}
                  onChange={e => setCourierForm(p => ({ ...p, courierStatus: e.target.value }))}
                >
                  <option value="">Select status…</option>
                  <option value="pending">Pending</option>
                  <option value="picked_up">Picked Up</option>
                  <option value="in_transit">In Transit</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                  <option value="failed">Failed</option>
                  <option value="returned">Returned</option>
                </select>
              </div>

              {/* Estimated Delivery */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1 flex items-center gap-1"><Clock size={11}/> Estimated Delivery</label>
                <input
                  type="date"
                  value={courierForm.estimatedDeliveryDate}
                  onChange={e => setCourierForm(p => ({ ...p, estimatedDeliveryDate: e.target.value }))}
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Timeline Note */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Add Timeline Note <span className="text-gray-400">(optional)</span></label>
                <input
                  value={courierForm.timelineNote}
                  onChange={e => setCourierForm(p => ({ ...p, timelineNote: e.target.value }))}
                  placeholder="e.g. Package arrived at Chattogram hub"
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              {/* Timeline Location */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Location <span className="text-gray-400">(optional)</span></label>
                <input
                  value={courierForm.timelineLocation}
                  onChange={e => setCourierForm(p => ({ ...p, timelineLocation: e.target.value }))}
                  placeholder="e.g. Chattogram Hub, Chittagong Branch"
                  className="w-full bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <div>
                {order.estimatedDeliveryDate && (
                  <p className="text-xs text-gray-500">
                    Current EDD: <span className="font-medium text-gray-700">{new Date(order.estimatedDeliveryDate).toLocaleDateString()}</span>
                  </p>
                )}
                {order.courierStatus && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Courier status: <span className="font-medium text-gray-700 capitalize">{order.courierStatus.replace('_', ' ')}</span>
                  </p>
                )}
              </div>
              <button
                onClick={saveCourierInfo}
                disabled={savingCourier || updating}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                <Save size={14} /> {savingCourier ? 'Saving…' : 'Save Courier Info'}
              </button>
            </div>

            {/* Timeline history */}
            {order.trackingTimeline?.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wider">Timeline History</p>
                <div className="space-y-2">
                  {[...order.trackingTimeline].reverse().map((t: any, i: number) => (
                    <div key={i} className="flex items-start gap-3 text-xs">
                      <div className="w-2 h-2 rounded-full bg-indigo-400 mt-1.5 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-gray-800">{t.title || t.status}</p>
                        <p className="text-gray-500">{t.description}</p>
                        {t.location && <p className="text-gray-400">{t.location}</p>}
                        <p className="text-gray-400">{new Date(t.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex items-center gap-2">
              <Package className="text-gray-400" size={20} />
              <h2 className="text-lg font-semibold text-gray-900">Items Ordered</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {order.items?.map((item: any, i: number) => (
                <div key={i} className="p-6 flex items-center gap-4">
                  <div className="w-16 h-16 bg-gray-50 rounded-lg border border-gray-200 relative overflow-hidden flex-shrink-0">
                    <Image src={item.image || "/placeholder.jpg"} alt={item.title} fill className="object-cover" sizes="64px" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-medium text-gray-900 truncate">{item.title}</h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {item.variantOptions 
                        ? Object.values(item.variantOptions).join(" | ")
                        : [item.color !== "Default" ? item.color : null, item.size !== "Default" ? item.size : null].filter(Boolean).join(" | ")
                      }
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">৳{item.price?.toLocaleString()} × {item.quantity}</p>
                    <p className="text-sm font-bold text-gray-900 mt-1">৳{(item.price * item.quantity)?.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-gray-50 p-6 space-y-3 border-t border-gray-200">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Subtotal</span>
                <span className="font-medium text-gray-900">৳{(order.totalAmount - (order.shippingCost || 0)).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Shipping</span>
                <span className="font-medium text-gray-900">৳{(order.shippingCost || 0).toLocaleString()}</span>
              </div>
              <div className="pt-3 border-t border-gray-200 flex justify-between">
                <span className="font-bold text-gray-900">Total</span>
                <span className="font-bold text-lg text-gray-900">৳{order.totalAmount?.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Customer Info */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <User className="text-gray-400" size={20} /> Customer
            </h2>
            <div className="space-y-3 text-sm">
              <p className="font-medium text-gray-900">{order.customerName}</p>
              <div className="flex items-center gap-2 text-gray-600">
                <Mail size={14} className="text-gray-400" />
                <a href={`mailto:${order.customerEmail}`} className="hover:text-blue-600 transition-colors">
                  {order.customerEmail}
                </a>
              </div>
              <div className="flex items-center gap-2 text-gray-600">
                <Phone size={14} className="text-gray-400" />
                <a href={order.shippingAddress?.phone ? `tel:${order.shippingAddress?.phone}` : '#'} className="hover:text-blue-600 transition-colors">
                  {order.shippingAddress?.phone || 'No phone saved'}
                </a>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <MapPin className="text-gray-400" size={20} /> Shipping Address
            </h2>
            <div className="text-sm text-gray-600 space-y-1">
              <p className="font-medium text-gray-900">{order.customerName}</p>
              <p>{order.shippingAddress?.addressLine1}</p>
              <p>{order.shippingAddress?.city}{order.shippingAddress?.postcode ? `, ${order.shippingAddress?.postcode}` : ''}</p>
              <p>{order.shippingAddress?.country}</p>
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <CreditCard className="text-gray-400" size={20} /> Payment Method
            </h2>
            <p className="text-sm text-gray-900 capitalize font-medium">
              {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 
               order.paymentMethod === 'bkash' ? 'bKash' : 
               order.paymentMethod === 'card' ? 'Credit/Debit Card' : 
               order.paymentMethod}
            </p>
          </div>
          
          {order.notes && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">Order Notes</h2>
              <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-100">
                {order.notes}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
